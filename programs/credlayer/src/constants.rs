use anchor_lang::prelude::*;

pub const PLATFORM_CONFIG_SEED: &[u8] = b"platform_config";
pub const MARKET_SEED: &[u8] = b"market";
pub const WALLET_RISK_SEED: &[u8] = b"wallet_risk";
pub const MARKET_ALERT_SEED: &[u8] = b"market_alert";
pub const REPORTER_SEED: &[u8] = b"reporter";

pub const DEFAULT_MAX_RISK_SCORE: u8 = 30;
pub const MAX_RISK_SCORE: u8 = 100;
pub const LOW_RISK_MAX: u8 = 29;
pub const MEDIUM_RISK_MAX: u8 = 59;

pub const CLASS_LOW: u8 = 0;
pub const CLASS_MEDIUM: u8 = 1;
pub const CLASS_HIGH: u8 = 2;

pub const DEFAULT_ATTESTATION_TTL_SECS: i64 = 30 * 24 * 60 * 60;
pub const MAX_ATTESTATION_TTL_CEILING_SECS: i64 = 365 * 24 * 60 * 60;

pub const MAX_SEVERITY: u8 = 4;
pub const MAX_ALERT_TYPE: u8 = 4;

pub const STATUS_NEW: u8 = 0;
pub const STATUS_UNDER_REVIEW: u8 = 1;
pub const STATUS_RESOLVED: u8 = 2;

pub const REASON_ELIGIBLE: u8 = 0;
pub const REASON_REVOKED: u8 = 1;
pub const REASON_EXPIRED: u8 = 2;
pub const REASON_SCORE_ABOVE_THRESHOLD: u8 = 3;
pub const REASON_INVALID_SCORE: u8 = 4;
