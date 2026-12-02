import type { Connection } from "@solana/web3.js";

/** Wraps an Anchor `.rpc()` call. The wallet signs; nothing in the browser holds the authority key. */
export async function send(call: () => Promise<string>, connection?: Connection): Promise<string> {
  const signature = await call();
  if (connection) await connection.confirmTransaction(signature, "confirmed");
  return signature;
}

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddress = (addr: string) => `https://explorer.solana.com/address/${addr}?cluster=devnet`;
