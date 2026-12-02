import type { MarketTradeEvent } from "../../frontend/lib/risk/types";

const start = Date.parse("2026-01-01T00:00:00.000Z");
const base = (id: string, walletAddress: string, seconds: number, quantity: number): MarketTradeEvent => ({
  id, marketId: "fixture-market-alpha", walletAddress, outcomeId: "yes", side: "buy", quantity,
  timestamp: new Date(start + seconds * 1000).toISOString(), transactionSignature: `fixture-signature-${id}`,
  source: "deterministic-test-fixture", sourceUrl: `fixture://market-event/${id}`, fixture: true,
});

/** Synthetic test-only data; never treat as live market activity. */
export const marketEventFixture = [
  base("baseline-1", "wallet-a", 30, 1),
  base("baseline-2", "wallet-b", 90, 1),
  base("spike-1", "wallet-a", 270, 2),
  base("spike-2", "wallet-b", 280, 2),
  base("spike-3", "wallet-c", 290, 2),
  base("spike-4", "wallet-a", 295, 2),
];
export const fixtureNow = start + 300 * 1000;
