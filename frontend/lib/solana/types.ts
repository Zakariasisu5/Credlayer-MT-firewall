export interface MarketRecord {
  address: string;
  marketId: string;
  marketNameHash: string;
  operator: string;
  maximumRiskScore: number;
  isActive: boolean;
  createdAt: number;
}

export interface WalletRiskAssessment {
  walletAddress: string;
  riskScore: number;
  classification: string;
  assessedAt: number;
  expiresAt: number;
  revoked: boolean;
  attestor: string;
  evidenceHash: string;
}

export interface MarketAlertRecord {
  address: string;
  marketAddress: string;
  alertId: string;
  severity: number;
  alertType: number;
  evidenceHash: string;
  reporter: string;
  createdAt: number;
  status: number;
}

export interface ActivityRecord {
  signature: string;
  slot: number;
  blockTime: number | null;
  confirmationStatus: string;
  failed: boolean;
}

export interface PlatformConfigurationRecord {
  programId: string;
  configAddress: string;
  initialized: boolean;
  paused: boolean | null;
  admin: string | null;
  authority: string | null;
  maxAttestationTtlSeconds: number | null;
}

export type WalletAttestationRecord = WalletRiskAssessment;
