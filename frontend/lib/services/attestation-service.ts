import type { WalletAttestationRecord } from "../solana/types";
import { getWalletRisk } from "./wallet-service";
import type { ServiceResult } from "./types";

export function getWalletAttestation(
  walletAddress: string | null,
): Promise<ServiceResult<WalletAttestationRecord | null>> {
  return getWalletRisk(walletAddress);
}
