import type { MarketAlertRecord } from "../solana/types";
import {
  accountLayouts,
  decodeMarketAlert,
  fetchProgramAccounts,
} from "../solana/accounts";
import type { ServiceResult } from "./types";

export async function getMarketAlerts(): Promise<ServiceResult<MarketAlertRecord[]>> {
  const accounts = await fetchProgramAccounts(accountLayouts.MarketIntegrityAlert);
  return {
    status: "available",
    data: accounts
      .map(({ pubkey, account }) => decodeMarketAlert(pubkey, account.data))
      .sort((left, right) => right.createdAt - left.createdAt),
  };
}
