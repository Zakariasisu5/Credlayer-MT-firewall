import { PublicKey, type AccountInfo } from "@solana/web3.js";
import { getConnection } from "./connection";
import { getSolanaErrorMessage } from "./errors";

export type AccountReadResult =
  | { status: "found"; address: string; account: AccountInfo<Buffer> }
  | { status: "not-found"; address: string }
  | { status: "error"; message: string };

export async function fetchAccountInfo(address: PublicKey): Promise<AccountReadResult> {
  try {
    const account = await getConnection().getAccountInfo(address);
    return account
      ? { status: "found", address: address.toBase58(), account }
      : { status: "not-found", address: address.toBase58() };
  } catch (error) {
    return { status: "error", message: getSolanaErrorMessage(error) };
  }
}
