import type { MarketRecord } from "../solana/types";
import {
  accountLayouts,
  decodeMarketAccount,
  fetchProgramAccounts,
} from "../solana/accounts";
import type { ServiceResult } from "./types";

export async function getMarkets(): Promise<ServiceResult<MarketRecord[]>> {
  const accounts = await fetchProgramAccounts(accountLayouts.MarketAccount);
  return {
    status: "available",
    data: accounts
      .map(({ pubkey, account }) => decodeMarketAccount(pubkey, account.data))
      .sort((left, right) => right.createdAt - left.createdAt),
  };
}
