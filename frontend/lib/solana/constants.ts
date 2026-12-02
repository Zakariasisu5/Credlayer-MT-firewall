export const SOLANA_NETWORKS = ["devnet", "mainnet-beta", "testnet", "localnet"] as const;
export type SolanaNetwork = (typeof SOLANA_NETWORKS)[number];

const configuredNetwork = process.env.NEXT_PUBLIC_SOLANA_NETWORK ?? "devnet";

function isSolanaNetwork(value: string): value is SolanaNetwork {
  return SOLANA_NETWORKS.includes(value as SolanaNetwork);
}

if (!isSolanaNetwork(configuredNetwork)) {
  throw new Error(`Unsupported NEXT_PUBLIC_SOLANA_NETWORK: ${configuredNetwork}`);
}

export const SOLANA_NETWORK = configuredNetwork;

const DEFAULT_RPC_URLS: Record<SolanaNetwork, string> = {
  devnet: "https://api.devnet.solana.com",
  "mainnet-beta": "https://api.mainnet-beta.solana.com",
  testnet: "https://api.testnet.solana.com",
  localnet: "http://127.0.0.1:8899",
};

export const SOLANA_RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC?.trim() || DEFAULT_RPC_URLS[SOLANA_NETWORK];
