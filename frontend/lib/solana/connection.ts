import { Connection } from "@solana/web3.js";
import { SOLANA_RPC_URL } from "./constants";

let connection: Connection | undefined;

export function getConnection(): Connection {
  connection ??= new Connection(SOLANA_RPC_URL, "confirmed");
  return connection;
}
