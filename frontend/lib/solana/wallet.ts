import type { PublicKey } from "@solana/web3.js";

export function formatWalletAddress(address: PublicKey): string {
  const value = address.toBase58();
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function getWalletErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/rejected|declined|cancelled|canceled/i.test(message)) {
    return "Wallet connection was cancelled.";
  }
  return "Wallet connection failed. Check your wallet and try again.";
}
