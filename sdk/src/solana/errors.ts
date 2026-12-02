import { AnchorError } from "@coral-xyz/anchor";

export const CREDLAYER_ERRORS: Record<string, string> = {
  Unauthorized: "You are not authorized for this action.",
  PlatformPaused: "CredLayer is paused.",
  InvalidAuthority: "Invalid authority address.",
  InvalidMarketId: "Invalid market identifier.",
  InvalidRiskScore: "Risk score must be 0 to 100.",
  InvalidThreshold: "Threshold must be 0 to 100.",
  InvalidClassification: "Classification does not match the score.",
  InvalidEvidenceHash: "Evidence hash must not be empty.",
  InvalidExpiry: "Expiry must be in the future.",
  ExpiryTooFar: "Expiry is beyond the allowed attestation lifetime.",
  AttestationRevoked: "This attestation has been revoked.",
  AlreadyRevoked: "This attestation is already revoked.",
  MarketInactive: "This market is not active.",
  InvalidSeverity: "Invalid alert severity.",
  InvalidAlertType: "Invalid alert type.",
  InvalidStatusTransition: "That status change is not allowed.",
  ReporterNotActive: "This reporter is not active.",
  AccountNotInitialized: "That account does not exist on-chain yet.",
  ConstraintSeeds: "Account address does not match the expected derivation.",
};

export interface DescribedError { code: string; message: string }

export function describeError(e: unknown): DescribedError {
  if (e instanceof AnchorError) {
    const code = e.error.errorCode.code;
    return { code, message: CREDLAYER_ERRORS[code] ?? e.error.errorMessage };
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (/User rejected|rejected the request/i.test(msg)) return { code: "UserRejected", message: "You rejected the request in your wallet." };
  return { code: "Unknown", message: msg };
}
