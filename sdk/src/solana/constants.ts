import { PublicKey } from "@solana/web3.js";

const env = (k: string): string | undefined => (typeof process !== "undefined" ? process.env[k] : undefined);

export const PROGRAM_ID = new PublicKey(env("CREDLAYER_PROGRAM_ID") ?? "HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y");
export const RPC_URL = env("CREDLAYER_RPC_URL") ?? "https://api.devnet.solana.com";
export const BPF_LOADER_UPGRADEABLE = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");

export const SEEDS = {
  platform: "platform_config",
  market: "market",
  walletRisk: "wallet_risk",
  alert: "market_alert",
  reporter: "reporter",
} as const;

export const DEFAULT_MAX_RISK_SCORE = 30;
export const SEVERITY = ["Informational", "Low", "Medium", "High", "Critical"] as const;
export const ALERT_TYPES = ["Coordinated wallet activity", "Suspicious funding relationships", "Unusual trading concentration", "Sudden activity spike", "Potential market manipulation"] as const;
export const ALERT_STATUS = ["New", "Under Review", "Resolved"] as const;
export const RISK_CLASS = ["Low Risk", "Medium Risk", "High Risk"] as const;
export const ELIGIBILITY_REASON = ["Eligible", "Attestation revoked", "Attestation expired", "Risk score above market threshold", "Invalid risk score"] as const;

export function classifyRisk(score: number): number {
  if (!Number.isInteger(score) || score < 0 || score > 100) throw new RangeError("Risk score must be an integer from 0 to 100");
  return score <= 29 ? 0 : score <= 59 ? 1 : 2;
}
