import type { WalletRiskAssessment } from "../solana/types";
import type { ServiceResult } from "./types";

export function getWalletRisk(
  walletAddress: string | null,
): ServiceResult<WalletRiskAssessment | null> {
  if (!walletAddress) {
    return { status: "unavailable", message: "Connect a Solana wallet to get started." };
  }
  return {
    status: "unavailable",
    message: "Connect a wallet and complete the risk-analysis integration to view a verified assessment.",
  };
}
