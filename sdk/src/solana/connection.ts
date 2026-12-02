import { Connection } from "@solana/web3.js";
import { RPC_URL } from "./constants";

let cached: Connection | undefined;
export function getConnection(): Connection {
  cached ??= new Connection(RPC_URL, "confirmed");
  return cached;
}
