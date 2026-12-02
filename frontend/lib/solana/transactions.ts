import {
  type Connection,
  type TransactionConfirmationStrategy,
  type TransactionSignature,
} from "@solana/web3.js";
import { getConnection } from "./connection";

export async function confirmTransaction(
  strategy: TransactionConfirmationStrategy | TransactionSignature,
  connection: Connection = getConnection(),
): Promise<void> {
  const confirmation = typeof strategy === "string"
    ? await connection.confirmTransaction(strategy, "confirmed")
    : await connection.confirmTransaction(strategy, "confirmed");
  if (confirmation.value.err) {
    throw new Error(`Solana transaction failed: ${JSON.stringify(confirmation.value.err)}`);
  }
}
