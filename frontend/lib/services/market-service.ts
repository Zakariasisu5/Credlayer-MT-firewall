import type { MarketRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export function getMarkets(): ServiceResult<MarketRecord[]> {
  return {
    status: "unavailable",
    message: "Market monitoring will become available when the market data integration is connected.",
  };
}
