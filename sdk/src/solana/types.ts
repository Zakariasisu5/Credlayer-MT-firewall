import type { BN } from "@coral-xyz/anchor";
import type { PublicKey } from "@solana/web3.js";

export interface PlatformConfigAccount { admin: PublicKey; authority: PublicKey; initialized: boolean; paused: boolean; maxAttestationTtlSecs: BN; bump: number }
export interface MarketAccountData { marketId: number[]; marketOperator: PublicKey; marketNameHash: number[]; maximumRiskScore: number; isActive: boolean; createdAt: BN; bump: number }
export interface WalletRiskAttestationData { wallet: PublicKey; riskScore: number; riskClassification: number; evidenceHash: number[]; attestor: PublicKey; assessedAt: BN; expiresAt: BN; revoked: boolean; assessmentVersion: number; bump: number }
export interface MarketIntegrityAlertData { market: PublicKey; alertId: BN; severity: number; alertType: number; evidenceHash: number[]; reporter: PublicKey; createdAt: BN; status: number; resolvedBy: PublicKey; resolvedAt: BN; updatedBy: PublicKey; updatedAt: BN; bump: number }
export interface ReporterAccountData { reporter: PublicKey; addedBy: PublicKey; active: boolean; addedAt: BN; bump: number }
export interface Keyed<T> { publicKey: PublicKey; account: T }
export type Bytes32 = number[];
