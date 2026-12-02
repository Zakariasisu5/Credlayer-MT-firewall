import type { MarketAlertRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export function getMarketAlerts(): ServiceResult<MarketAlertRecord[]> {
  return {
    status: "unavailable",
    message: "Alert integration pending. No verified market integrity alerts are currently available.",
  };
}
