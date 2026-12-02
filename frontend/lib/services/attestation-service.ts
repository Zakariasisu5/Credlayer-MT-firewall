import type { WalletAttestationRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export function getWalletAttestation(
  walletAddress: string | null,
): ServiceResult<WalletAttestationRecord | null> {
  if (!walletAddress) {
    return { status: "unavailable", message: "Connect a Solana wallet to get started." };
  }
  return {
    status: "unavailable",
    message: "Wallet attestations will be available after the Anchor program and IDL are integrated.",
  };
}
