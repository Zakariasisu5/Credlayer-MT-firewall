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
  instructionName: string | null;
  relatedAddress: string | null;
  relatedEntity: string | null;
}

export interface PlatformConfigurationRecord {
  programId: string;
  configAddress: string;
  initialized: boolean;
  paused: boolean;
  admin: string;
  authority: string;
  maxAttestationTtlSeconds: number;
}

export interface ReporterRecord {
  address: string;
  walletAddress: string;
  addedBy: string;
  active: boolean;
  addedAt: number;
}

export type WalletAttestationRecord = WalletRiskAssessment;
