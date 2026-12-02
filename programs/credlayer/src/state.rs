use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct PlatformConfig {
    pub admin: Pubkey,
    pub authority: Pubkey,
    pub initialized: bool,
    pub paused: bool,
    pub max_attestation_ttl_secs: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct MarketAccount {
    pub market_id: [u8; 32],
    pub market_operator: Pubkey,
    pub market_name_hash: [u8; 32],
    pub maximum_risk_score: u8,
    pub is_active: bool,
    pub created_at: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct WalletRiskAttestation {
    pub wallet: Pubkey,
    pub risk_score: u8,
    pub risk_classification: u8,
    pub evidence_hash: [u8; 32],
    pub attestor: Pubkey,
    pub assessed_at: i64,
    pub expires_at: i64,
    pub revoked: bool,
    pub assessment_version: u16,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct MarketIntegrityAlert {
    pub market: Pubkey,
    pub alert_id: u64,
    pub severity: u8,
    pub alert_type: u8,
    pub evidence_hash: [u8; 32],
    pub reporter: Pubkey,
    pub created_at: i64,
    pub status: u8,
    pub resolved_by: Pubkey,
    pub resolved_at: i64,
    pub updated_by: Pubkey,
    pub updated_at: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct ReporterAccount {
    pub reporter: Pubkey,
    pub added_by: Pubkey,
    pub active: bool,
    pub added_at: i64,
    pub bump: u8,
}
