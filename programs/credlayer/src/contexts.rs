use anchor_lang::prelude::*;
use crate::{constants::*, errors::CredLayerError, state::*};

#[derive(Accounts)]
pub struct InitializePlatform<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + PlatformConfig::INIT_SPACE, seeds = [PLATFORM_CONFIG_SEED], bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    /// Only the program's upgrade authority may initialise, preventing front-running.
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ CredLayerError::Unauthorized)]
    pub program: Program<'info, crate::program::Credlayer>,
    #[account(constraint = program_data.upgrade_authority_address == Some(admin.key()) @ CredLayerError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

/// Admin-only platform changes (authority, pause, attestation lifetime).
#[derive(Accounts)]
pub struct AdminAction<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump, has_one = admin @ CredLayerError::Unauthorized)]
    pub platform_config: Account<'info, PlatformConfig>,
}

#[derive(Accounts)]
pub struct AddReporter<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump, has_one = admin @ CredLayerError::Unauthorized)]
    pub platform_config: Account<'info, PlatformConfig>,
    /// CHECK: only used as a PDA seed and stored key; it does not need to sign.
    pub reporter_wallet: UncheckedAccount<'info>,
    #[account(init, payer = admin, space = 8 + ReporterAccount::INIT_SPACE, seeds = [REPORTER_SEED, reporter_wallet.key().as_ref()], bump)]
    pub reporter_account: Account<'info, ReporterAccount>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetReporterActive<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump, has_one = admin @ CredLayerError::Unauthorized)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(mut, seeds = [REPORTER_SEED, reporter_account.reporter.as_ref()], bump = reporter_account.bump)]
    pub reporter_account: Account<'info, ReporterAccount>,
}

#[derive(Accounts)]
#[instruction(market_id: [u8; 32])]
pub struct RegisterMarket<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(init, payer = operator, space = 8 + MarketAccount::INIT_SPACE, seeds = [MARKET_SEED, market_id.as_ref()], bump)]
    pub market: Account<'info, MarketAccount>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateMarketPolicy<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(mut, seeds = [MARKET_SEED, market.market_id.as_ref()], bump = market.bump)]
    pub market: Account<'info, MarketAccount>,
}

#[derive(Accounts)]
#[instruction(wallet: Pubkey)]
pub struct SubmitWalletAttestation<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump, has_one = authority @ CredLayerError::Unauthorized)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(init, payer = authority, space = 8 + WalletRiskAttestation::INIT_SPACE, seeds = [WALLET_RISK_SEED, wallet.as_ref()], bump)]
    pub attestation: Account<'info, WalletRiskAttestation>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateWalletAttestation<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump, has_one = authority @ CredLayerError::Unauthorized)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(mut, seeds = [WALLET_RISK_SEED, attestation.wallet.as_ref()], bump = attestation.bump)]
    pub attestation: Account<'info, WalletRiskAttestation>,
}

#[derive(Accounts)]
pub struct RevokeWalletAttestation<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(mut, seeds = [WALLET_RISK_SEED, attestation.wallet.as_ref()], bump = attestation.bump)]
    pub attestation: Account<'info, WalletRiskAttestation>,
}

#[derive(Accounts)]
#[instruction(alert_id: u64)]
pub struct SubmitMarketAlert<'info> {
    #[account(mut)]
    pub reporter: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(seeds = [REPORTER_SEED, reporter.key().as_ref()], bump = reporter_account.bump)]
    pub reporter_account: Account<'info, ReporterAccount>,
    #[account(seeds = [MARKET_SEED, market.market_id.as_ref()], bump = market.bump)]
    pub market: Account<'info, MarketAccount>,
    #[account(init, payer = reporter, space = 8 + MarketIntegrityAlert::INIT_SPACE, seeds = [MARKET_ALERT_SEED, market.market_id.as_ref(), &alert_id.to_le_bytes()], bump)]
    pub alert: Account<'info, MarketIntegrityAlert>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateAlertStatus<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(seeds = [MARKET_SEED, market.market_id.as_ref()], bump = market.bump)]
    pub market: Account<'info, MarketAccount>,
    #[account(
        mut,
        seeds = [MARKET_ALERT_SEED, market.market_id.as_ref(), &alert.alert_id.to_le_bytes()],
        bump = alert.bump,
        constraint = alert.market == market.key() @ CredLayerError::AlertMarketMismatch
    )]
    pub alert: Account<'info, MarketIntegrityAlert>,
}

#[derive(Accounts)]
pub struct CheckMarketEligibility<'info> {
    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,
    #[account(seeds = [MARKET_SEED, market.market_id.as_ref()], bump = market.bump)]
    pub market: Account<'info, MarketAccount>,
    /// CHECK: the wallet being checked; only its address is used (to derive the attestation PDA).
    pub wallet: UncheckedAccount<'info>,
    #[account(seeds = [WALLET_RISK_SEED, wallet.key().as_ref()], bump = attestation.bump)]
    pub attestation: Account<'info, WalletRiskAttestation>,
}
