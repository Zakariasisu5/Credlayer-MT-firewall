import { PublicKey } from "@solana/web3.js";
import { fetchAccountInfo, decodeWalletAttestation } from "../solana/accounts";
import { deriveWalletAttestationAddress, requireProgramId } from "../solana/program";
import type { WalletRiskAssessment } from "../solana/types";
import type { ServiceResult } from "./types";

export async function getWalletRisk(
  walletAddress: string | null,
): Promise<ServiceResult<WalletRiskAssessment | null>> {
  if (!walletAddress) {
    return { status: "unavailable", message: "Connect a Solana wallet to get started." };
  }

  const wallet = new PublicKey(walletAddress);
  const attestationAddress = deriveWalletAttestationAddress(requireProgramId(), wallet);
  const result = await fetchAccountInfo(attestationAddress);

  if (result.status === "error") {
    throw new Error(result.message);
  }
  if (result.status === "found" && !result.account.owner.equals(requireProgramId())) {
    throw new Error("Wallet attestation is not owned by the configured CredLayer program.");
  }

  return {
    status: "available",
    data: result.status === "found"
      ? decodeWalletAttestation(attestationAddress, result.account.data)
      : null,
  };
}
