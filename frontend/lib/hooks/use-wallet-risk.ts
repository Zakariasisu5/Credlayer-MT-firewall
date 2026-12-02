import { useCallback } from "react";
import { getWalletRisk } from "../services/wallet-service";
import { useServiceResource } from "./use-service-resource";

export function useWalletRisk(walletAddress: string | null) {
  const load = useCallback(() => getWalletRisk(walletAddress), [walletAddress]);
  return useServiceResource(load);
}
