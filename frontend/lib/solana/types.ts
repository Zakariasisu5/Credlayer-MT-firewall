export interface MarketRecord {
  address: string;
  name: string;
  isActive: boolean;
}

export interface WalletRiskAssessment {
  walletAddress: string;
  riskScore: number;
  classification: string;
  assessedAt: number;
  evidenceHash: string;
}

export interface MarketAlertRecord {
  address: string;
  marketAddress: string;
  alertId: string;
  severity: string;
  alertType: string;
  createdAt: number;
  status: string;
}

export interface ActivityRecord {
  signature: string;
  slot: number;
  blockTime: number | null;
}

export interface WalletAttestationRecord {
  walletAddress: string;
  riskScore: number;
  classification: string;
  assessedAt: number;
  expiresAt: number;
  revoked: boolean;
  evidenceHash: string;
}
