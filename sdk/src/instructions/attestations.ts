import { BN } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { platformPda, walletRiskPda } from "../solana/accounts";
import { classifyRisk } from "../solana/constants";
import type { CredLayerProgram } from "../solana/program";
import type { Bytes32 } from "../solana/types";

const signer = (p: CredLayerProgram) => p.provider.publicKey as PublicKey;

/** Must be signed by the configured authority. Server-side only in production; never ship that key to the browser. */
export const publishAttestation = (p: CredLayerProgram, wallet: PublicKey, riskScore: number, evidenceHash: Bytes32, expiresAtUnix: number) =>
  p.methods.submitWalletAttestation(wallet, riskScore, classifyRisk(riskScore), evidenceHash, new BN(expiresAtUnix))
    .accountsPartial({ authority: signer(p), platformConfig: platformPda(p.programId), attestation: walletRiskPda(wallet, p.programId), systemProgram: SystemProgram.programId }).rpc();

export const updateAttestation = (p: CredLayerProgram, wallet: PublicKey, riskScore: number, evidenceHash: Bytes32, expiresAtUnix: number) =>
  p.methods.updateWalletAttestation(riskScore, classifyRisk(riskScore), evidenceHash, new BN(expiresAtUnix))
    .accountsPartial({ authority: signer(p), platformConfig: platformPda(p.programId), attestation: walletRiskPda(wallet, p.programId) }).rpc();

export const revokeAttestation = (p: CredLayerProgram, wallet: PublicKey) =>
  p.methods.revokeWalletAttestation().accountsPartial({ signer: signer(p), platformConfig: platformPda(p.programId), attestation: walletRiskPda(wallet, p.programId) }).rpc();
