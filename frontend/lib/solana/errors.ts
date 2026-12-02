export function getSolanaErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return "The Solana RPC request failed.";
}
