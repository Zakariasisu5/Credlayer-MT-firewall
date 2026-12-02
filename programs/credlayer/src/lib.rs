use anchor_lang::prelude::*;

pub mod constants;
pub mod contexts;
pub mod errors;
pub mod events;
pub mod state;
pub mod utils;

pub use constants::*;
pub use contexts::*;
pub use errors::*;
pub use events::*;
pub use state::*;
pub use utils::*;

declare_id!("HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y");

#[program]
pub mod credlayer {
    use super::*;

    pub fn initialize_platform(ctx: Context<InitializePlatform>, authority: Pubkey) -> Result<()> {
        require!(authority != Pubkey::default(), CredLayerError::InvalidAuthority);
        let now = Clock::get()?.unix_timestamp;
        let admin = ctx.accounts.admin.key();
        let cfg = &mut ctx.accounts.platform_config;
        cfg.admin = admin;
        cfg.authority = authority;
        cfg.initialized = true;
        cfg.paused = false;
        cfg.max_attestation_ttl_secs = DEFAULT_ATTESTATION_TTL_SECS;
        cfg.bump = ctx.bumps.platform_config;
        emit!(PlatformInitialized { admin, authority, timestamp: now });
        Ok(())
    }

    pub fn update_authority(ctx: Context<AdminAction>, new_authority: Pubkey) -> Result<()> {
        require!(new_authority != Pubkey::default(), CredLayerError::InvalidAuthority);
        let now = Clock::get()?.unix_timestamp;
        let updated_by = ctx.accounts.admin.key();
        let cfg = &mut ctx.accounts.platform_config;
        let old_authority = cfg.authority;
        cfg.authority = new_authority;
        emit!(AuthorityUpdated { old_authority, new_authority, updated_by, timestamp: now });
        Ok(())
    }

    pub fn set_paused(ctx: Context<AdminAction>, paused: bool) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let updated_by = ctx.accounts.admin.key();
        ctx.accounts.platform_config.paused = paused;
        emit!(PlatformPauseChanged { paused, updated_by, timestamp: now });
        Ok(())
    }

    pub fn set_attestation_ttl(ctx: Context<AdminAction>, max_ttl_secs: i64) -> Result<()> {
        require!(max_ttl_secs > 0 && max_ttl_secs <= MAX_ATTESTATION_TTL_CEILING_SECS, CredLayerError::InvalidTtl);
        ctx.accounts.platform_config.max_attestation_ttl_secs = max_ttl_secs;
        Ok(())
    }

    pub fn add_reporter(ctx: Context<AddReporter>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let admin = ctx.accounts.admin.key();
        let reporter = ctx.accounts.reporter_wallet.key();
        require!(reporter != Pubkey::default(), CredLayerError::InvalidWallet);
        let acc = &mut ctx.accounts.reporter_account;
        acc.reporter = reporter;
        acc.added_by = admin;
        acc.active = true;
        acc.added_at = now;
        acc.bump = ctx.bumps.reporter_account;
        emit!(ReporterStatusChanged { reporter, active: true, updated_by: admin, timestamp: now });
        Ok(())
    }

    pub fn set_reporter_active(ctx: Context<SetReporterActive>, active: bool) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let admin = ctx.accounts.admin.key();
        let acc = &mut ctx.accounts.reporter_account;
        acc.active = active;
        emit!(ReporterStatusChanged { reporter: acc.reporter, active, updated_by: admin, timestamp: now });
        Ok(())
    }

    pub fn register_market(
        ctx: Context<RegisterMarket>,
        market_id: [u8; 32],
        market_name_hash: [u8; 32],
        max_risk_score: Option<u8>,
    ) -> Result<()> {
        require!(!ctx.accounts.platform_config.paused, CredLayerError::PlatformPaused);
        require!(market_id != [0u8; 32], CredLayerError::InvalidMarketId);
        let threshold = max_risk_score.unwrap_or(DEFAULT_MAX_RISK_SCORE);
        require!(threshold <= MAX_RISK_SCORE, CredLayerError::InvalidThreshold);
        let now = Clock::get()?.unix_timestamp;
        let operator = ctx.accounts.operator.key();
        let market_key = ctx.accounts.market.key();
        let m = &mut ctx.accounts.market;
        m.market_id = market_id;
        m.market_operator = operator;
        m.market_name_hash = market_name_hash;
        m.maximum_risk_score = threshold;
        m.is_active = true;
        m.created_at = now;
        m.bump = ctx.bumps.market;
        emit!(MarketRegistered { market: market_key, market_id, operator, max_risk_score: threshold, timestamp: now });
        Ok(())
    }

    pub fn update_market_policy(
        ctx: Context<UpdateMarketPolicy>,
        max_risk_score: Option<u8>,
        is_active: Option<bool>,
    ) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        require!(
            signer == ctx.accounts.market.market_operator || signer == ctx.accounts.platform_config.admin,
            CredLayerError::Unauthorized
        );
        require!(max_risk_score.is_some() || is_active.is_some(), CredLayerError::NothingToUpdate);
        let now = Clock::get()?.unix_timestamp;
        let market_key = ctx.accounts.market.key();
        let m = &mut ctx.accounts.market;
        if let Some(t) = max_risk_score {
            require!(t <= MAX_RISK_SCORE, CredLayerError::InvalidThreshold);
            m.maximum_risk_score = t;
        }
        if let Some(a) = is_active {
            m.is_active = a;
        }
        emit!(MarketPolicyUpdated { market: market_key, updated_by: signer, max_risk_score: m.maximum_risk_score, is_active: m.is_active, timestamp: now });
        Ok(())
    }

    pub fn submit_wallet_attestation(
        ctx: Context<SubmitWalletAttestation>,
        wallet: Pubkey,
        risk_score: u8,
        risk_classification: u8,
        evidence_hash: [u8; 32],
        expires_at: i64,
    ) -> Result<()> {
        require!(!ctx.accounts.platform_config.paused, CredLayerError::PlatformPaused);
        require!(wallet != Pubkey::default(), CredLayerError::InvalidWallet);
        let now = Clock::get()?.unix_timestamp;
        validate_assessment(&ctx.accounts.platform_config, now, risk_score, risk_classification, &evidence_hash, expires_at)?;
        let attestor = ctx.accounts.authority.key();
        let a = &mut ctx.accounts.attestation;
        a.wallet = wallet;
        a.risk_score = risk_score;
        a.risk_classification = risk_classification;
        a.evidence_hash = evidence_hash;
        a.attestor = attestor;
        a.assessed_at = now;
        a.expires_at = expires_at;
        a.revoked = false;
        a.assessment_version = 1;
        a.bump = ctx.bumps.attestation;
        emit!(WalletAttestationSubmitted { wallet, risk_score, risk_classification, evidence_hash, attestor, expires_at, assessment_version: 1, timestamp: now });
        Ok(())
    }

    pub fn update_wallet_attestation(
        ctx: Context<UpdateWalletAttestation>,
        risk_score: u8,
        risk_classification: u8,
        evidence_hash: [u8; 32],
        expires_at: i64,
    ) -> Result<()> {
        require!(!ctx.accounts.platform_config.paused, CredLayerError::PlatformPaused);
        require!(!ctx.accounts.attestation.revoked, CredLayerError::AttestationRevoked);
        let now = Clock::get()?.unix_timestamp;
        validate_assessment(&ctx.accounts.platform_config, now, risk_score, risk_classification, &evidence_hash, expires_at)?;
        let attestor = ctx.accounts.authority.key();
        let a = &mut ctx.accounts.attestation;
        a.assessment_version = a.assessment_version.checked_add(1).ok_or(CredLayerError::MathOverflow)?;
        a.risk_score = risk_score;
        a.risk_classification = risk_classification;
        a.evidence_hash = evidence_hash;
        a.attestor = attestor;
        a.assessed_at = now;
        a.expires_at = expires_at;
        emit!(WalletAttestationUpdated { wallet: a.wallet, risk_score, risk_classification, evidence_hash, attestor, expires_at, assessment_version: a.assessment_version, timestamp: now });
        Ok(())
    }

    pub fn revoke_wallet_attestation(ctx: Context<RevokeWalletAttestation>) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        require!(
            signer == ctx.accounts.platform_config.authority || signer == ctx.accounts.platform_config.admin,
            CredLayerError::Unauthorized
        );
        let a = &mut ctx.accounts.attestation;
        require!(!a.revoked, CredLayerError::AlreadyRevoked);
        a.revoked = true;
        let now = Clock::get()?.unix_timestamp;
        emit!(WalletAttestationRevoked { wallet: a.wallet, revoked_by: signer, timestamp: now });
        Ok(())
    }

    pub fn submit_market_alert(
        ctx: Context<SubmitMarketAlert>,
        alert_id: u64,
        severity: u8,
        alert_type: u8,
        evidence_hash: [u8; 32],
    ) -> Result<()> {
        require!(!ctx.accounts.platform_config.paused, CredLayerError::PlatformPaused);
        require!(ctx.accounts.reporter_account.active, CredLayerError::ReporterNotActive);
        require!(ctx.accounts.market.is_active, CredLayerError::MarketInactive);
        require!(severity <= MAX_SEVERITY, CredLayerError::InvalidSeverity);
        require!(alert_type <= MAX_ALERT_TYPE, CredLayerError::InvalidAlertType);
        require!(evidence_hash != [0u8; 32], CredLayerError::InvalidEvidenceHash);
        let now = Clock::get()?.unix_timestamp;
        let reporter = ctx.accounts.reporter.key();
        let market_key = ctx.accounts.market.key();
        let al = &mut ctx.accounts.alert;
        al.market = market_key;
        al.alert_id = alert_id;
        al.severity = severity;
        al.alert_type = alert_type;
        al.evidence_hash = evidence_hash;
        al.reporter = reporter;
        al.created_at = now;
        al.status = STATUS_NEW;
        al.resolved_by = Pubkey::default();
        al.resolved_at = 0;
        al.updated_by = reporter;
        al.updated_at = now;
        al.bump = ctx.bumps.alert;
        emit!(MarketAlertSubmitted { market: market_key, alert_id, severity, alert_type, evidence_hash, reporter, timestamp: now });
        Ok(())
    }

    pub fn update_alert_status(ctx: Context<UpdateAlertStatus>, new_status: u8) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        require!(
            signer == ctx.accounts.market.market_operator || signer == ctx.accounts.platform_config.admin,
            CredLayerError::Unauthorized
        );
        let now = Clock::get()?.unix_timestamp;
        let market_key = ctx.accounts.market.key();
        let al = &mut ctx.accounts.alert;
        let old_status = al.status;
        let allowed = matches!(
            (old_status, new_status),
            (STATUS_NEW, STATUS_UNDER_REVIEW) | (STATUS_NEW, STATUS_RESOLVED) | (STATUS_UNDER_REVIEW, STATUS_RESOLVED)
        );
        require!(allowed, CredLayerError::InvalidStatusTransition);
        al.status = new_status;
        al.updated_by = signer;
        al.updated_at = now;
        if new_status == STATUS_RESOLVED {
            al.resolved_by = signer;
            al.resolved_at = now;
        }
        emit!(MarketAlertStatusUpdated { market: market_key, alert_id: al.alert_id, old_status, new_status, updated_by: signer, timestamp: now });
        Ok(())
    }

    /// Risk-policy check only. Returns (and logs) whether the wallet's attestation satisfies the
    /// market's threshold. It does not enforce anything on other programs.
    pub fn check_market_eligibility(ctx: Context<CheckMarketEligibility>) -> Result<bool> {
        require!(!ctx.accounts.platform_config.paused, CredLayerError::PlatformPaused);
        let market = &ctx.accounts.market;
        require!(market.is_active, CredLayerError::MarketInactive);
        let att = &ctx.accounts.attestation;
        require_keys_eq!(att.wallet, ctx.accounts.wallet.key(), CredLayerError::WalletMismatch);
        let now = Clock::get()?.unix_timestamp;
        let reason = if att.revoked {
            REASON_REVOKED
        } else if now >= att.expires_at {
            REASON_EXPIRED
        } else if att.risk_score > MAX_RISK_SCORE {
            REASON_INVALID_SCORE
        } else if att.risk_score > market.maximum_risk_score {
            REASON_SCORE_ABOVE_THRESHOLD
        } else {
            REASON_ELIGIBLE
        };
        let eligible = reason == REASON_ELIGIBLE;
        emit!(MarketEligibilityChecked {
            market: market.key(),
            wallet: att.wallet,
            risk_score: att.risk_score,
            max_risk_score: market.maximum_risk_score,
            eligible,
            reason,
            timestamp: now
        });
        Ok(eligible)
    }
}
