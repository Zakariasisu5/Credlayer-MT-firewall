use anchor_lang::prelude::*;
use crate::{constants::*, errors::CredLayerError, state::PlatformConfig};

/// 0-29 Low, 30-59 Medium, 60-100 High. Higher score = higher risk.
pub fn classify(score: u8) -> u8 {
    if score <= LOW_RISK_MAX { CLASS_LOW } else if score <= MEDIUM_RISK_MAX { CLASS_MEDIUM } else { CLASS_HIGH }
}

pub fn validate_assessment(
    platform: &PlatformConfig,
    now: i64,
    score: u8,
    classification: u8,
    evidence_hash: &[u8; 32],
    expires_at: i64,
) -> Result<()> {
    require!(score <= MAX_RISK_SCORE, CredLayerError::InvalidRiskScore);
    require!(classification == classify(score), CredLayerError::InvalidClassification);
    require!(*evidence_hash != [0u8; 32], CredLayerError::InvalidEvidenceHash);
    require!(expires_at > now, CredLayerError::InvalidExpiry);
    let lifetime = expires_at.checked_sub(now).ok_or(CredLayerError::MathOverflow)?;
    require!(lifetime <= platform.max_attestation_ttl_secs, CredLayerError::ExpiryTooFar);
    Ok(())
}
