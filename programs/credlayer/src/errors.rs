use anchor_lang::prelude::*;

#[error_code]
pub enum CredLayerError {
    #[msg("Signer is not authorized for this action")]
    Unauthorized,
    #[msg("Platform is paused")]
    PlatformPaused,
    #[msg("Invalid authority address")]
    InvalidAuthority,
    #[msg("Invalid market identifier")]
    InvalidMarketId,
    #[msg("Risk score must be between 0 and 100")]
    InvalidRiskScore,
    #[msg("Risk threshold must be between 0 and 100")]
    InvalidThreshold,
    #[msg("Risk classification does not match the risk score")]
    InvalidClassification,
    #[msg("Evidence hash must not be all zeros")]
    InvalidEvidenceHash,
    #[msg("Expiry must be in the future")]
    InvalidExpiry,
    #[msg("Expiry exceeds the configured maximum attestation lifetime")]
    ExpiryTooFar,
    #[msg("Invalid wallet address")]
    InvalidWallet,
    #[msg("Wallet attestation has been revoked")]
    AttestationRevoked,
    #[msg("Wallet attestation is already revoked")]
    AlreadyRevoked,
    #[msg("Market is not active")]
    MarketInactive,
    #[msg("Invalid alert severity")]
    InvalidSeverity,
    #[msg("Invalid alert type")]
    InvalidAlertType,
    #[msg("Invalid alert status transition")]
    InvalidStatusTransition,
    #[msg("Reporter is not active")]
    ReporterNotActive,
    #[msg("Alert does not belong to this market")]
    AlertMarketMismatch,
    #[msg("Attestation wallet does not match the supplied wallet")]
    WalletMismatch,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("No fields were provided to update")]
    NothingToUpdate,
    #[msg("Invalid attestation lifetime")]
    InvalidTtl,
}
