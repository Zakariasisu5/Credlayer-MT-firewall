use anchor_lang::prelude::*;

#[event]
pub struct PlatformInitialized { pub admin: Pubkey, pub authority: Pubkey, pub timestamp: i64 }
#[event]
pub struct AuthorityUpdated { pub old_authority: Pubkey, pub new_authority: Pubkey, pub updated_by: Pubkey, pub timestamp: i64 }
#[event]
pub struct PlatformPauseChanged { pub paused: bool, pub updated_by: Pubkey, pub timestamp: i64 }
#[event]
pub struct ReporterStatusChanged { pub reporter: Pubkey, pub active: bool, pub updated_by: Pubkey, pub timestamp: i64 }
#[event]
pub struct MarketRegistered { pub market: Pubkey, pub market_id: [u8; 32], pub operator: Pubkey, pub max_risk_score: u8, pub timestamp: i64 }
#[event]
pub struct MarketPolicyUpdated { pub market: Pubkey, pub updated_by: Pubkey, pub max_risk_score: u8, pub is_active: bool, pub timestamp: i64 }
#[event]
pub struct WalletAttestationSubmitted { pub wallet: Pubkey, pub risk_score: u8, pub risk_classification: u8, pub evidence_hash: [u8; 32], pub attestor: Pubkey, pub expires_at: i64, pub assessment_version: u16, pub timestamp: i64 }
#[event]
pub struct WalletAttestationUpdated { pub wallet: Pubkey, pub risk_score: u8, pub risk_classification: u8, pub evidence_hash: [u8; 32], pub attestor: Pubkey, pub expires_at: i64, pub assessment_version: u16, pub timestamp: i64 }
#[event]
pub struct WalletAttestationRevoked { pub wallet: Pubkey, pub revoked_by: Pubkey, pub timestamp: i64 }
#[event]
pub struct MarketAlertSubmitted { pub market: Pubkey, pub alert_id: u64, pub severity: u8, pub alert_type: u8, pub evidence_hash: [u8; 32], pub reporter: Pubkey, pub timestamp: i64 }
#[event]
pub struct MarketAlertStatusUpdated { pub market: Pubkey, pub alert_id: u64, pub old_status: u8, pub new_status: u8, pub updated_by: Pubkey, pub timestamp: i64 }
#[event]
pub struct MarketEligibilityChecked { pub market: Pubkey, pub wallet: Pubkey, pub risk_score: u8, pub max_risk_score: u8, pub eligible: bool, pub reason: u8, pub timestamp: i64 }
