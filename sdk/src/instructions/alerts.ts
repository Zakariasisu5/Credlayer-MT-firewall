import { BN } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { alertPda, marketPda, platformPda, reporterPda } from "../solana/accounts";
import type { CredLayerProgram } from "../solana/program";
import type { Bytes32 } from "../solana/types";

const signer = (p: CredLayerProgram) => p.provider.publicKey as PublicKey;

/** The connected wallet must be a registered, active reporter. alertId must be unused for this market. */
export const submitAlert = (p: CredLayerProgram, marketId: Bytes32, alertId: number, severity: number, alertType: number, evidenceHash: Bytes32) =>
  p.methods.submitMarketAlert(new BN(alertId), severity, alertType, evidenceHash)
    .accountsPartial({ reporter: signer(p), platformConfig: platformPda(p.programId), reporterAccount: reporterPda(signer(p), p.programId), market: marketPda(marketId, p.programId), alert: alertPda(marketId, alertId, p.programId), systemProgram: SystemProgram.programId }).rpc();

/** newStatus: 1 = Under Review, 2 = Resolved. Signer must be the market operator or platform admin. */
export const updateAlertStatus = (p: CredLayerProgram, marketId: Bytes32, alertId: number, newStatus: 1 | 2) =>
  p.methods.updateAlertStatus(newStatus)
    .accountsPartial({ signer: signer(p), platformConfig: platformPda(p.programId), market: marketPda(marketId, p.programId), alert: alertPda(marketId, alertId, p.programId) }).rpc();
