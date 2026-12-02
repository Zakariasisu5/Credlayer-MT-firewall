import type { PublicKey } from "@solana/web3.js";
import { marketPda, platformPda, walletRiskPda } from "../solana/accounts";
import type { CredLayerProgram } from "../solana/program";
import type { Bytes32 } from "../solana/types";

/** Read-only simulation; returns true/false from the program's return data. Throws on inactive market, paused platform or missing attestation. */
export const checkMarketEligibility = (p: CredLayerProgram, marketId: Bytes32, wallet: PublicKey): Promise<boolean> =>
  p.methods.checkMarketEligibility()
    .accountsPartial({ platformConfig: platformPda(p.programId), market: marketPda(marketId, p.programId), wallet, attestation: walletRiskPda(wallet, p.programId) }).view() as Promise<boolean>;
