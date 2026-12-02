import { PublicKey, SystemProgram } from "@solana/web3.js";
import { marketPda, platformPda } from "../solana/accounts";
import type { CredLayerProgram } from "../solana/program";
import type { Bytes32 } from "../solana/types";

const wallet = (p: CredLayerProgram) => p.provider.publicKey as PublicKey;

/** maxRiskScore omitted = program default of 30. The connected wallet becomes the market operator. */
export const registerMarket = (p: CredLayerProgram, marketId: Bytes32, nameHash: Bytes32, maxRiskScore?: number) =>
  p.methods.registerMarket(marketId, nameHash, maxRiskScore ?? null)
    .accountsPartial({ operator: wallet(p), platformConfig: platformPda(p.programId), market: marketPda(marketId, p.programId), systemProgram: SystemProgram.programId }).rpc();

export const updateMarketPolicy = (p: CredLayerProgram, marketId: Bytes32, patch: { maxRiskScore?: number; isActive?: boolean }) =>
  p.methods.updateMarketPolicy(patch.maxRiskScore ?? null, patch.isActive ?? null)
    .accountsPartial({ signer: wallet(p), platformConfig: platformPda(p.programId), market: marketPda(marketId, p.programId) }).rpc();
