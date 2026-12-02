export type MarketEventSide = "buy" | "sell";

/** A normalized, source-attributed market trade. Test fixtures must be labelled separately. */
export interface MarketTradeEvent {
  id: string;
  marketId: string;
  walletAddress: string;
  outcomeId: string;
  side: MarketEventSide;
  quantity: number;
  timestamp: string;
  transactionSignature: string;
  source: string;
  sourceUrl: string;
  fixture?: boolean;
}

export interface RiskEvidence {
  rule: "activity_spike" | "wallet_concentration" | "synchronized_participation";
  observed: number;
  threshold: number;
  description: string;
  references: string[];
}

export interface RiskAssessment {
  id: string;
  subjectId: string;
  score: number;
  classification: "low" | "medium" | "high";
  assessedAt: string;
  windowStart: string | null;
  windowEnd: string | null;
  coverage: { events: number; wallets: number; windowSeconds: number; completeHistory: false };
  evidence: RiskEvidence[];
  caveat: string;
}

export interface MarketAnalysis {
  marketId: string;
  assessment: RiskAssessment;
  walletAssessments: RiskAssessment[];
}
