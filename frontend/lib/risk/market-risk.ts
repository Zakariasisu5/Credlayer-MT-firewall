import type { MarketAnalysis, MarketTradeEvent, RiskAssessment, RiskEvidence } from "./types";

const WINDOW_SECONDS = 5 * 60;
const SPIKE_MULTIPLIER = 3;
const CONCENTRATION_THRESHOLD = 0.6;
const SYNCHRONIZED_WINDOW_SECONDS = 60;
const MAX_SCORE = 100;

function validEvents(events: MarketTradeEvent[]): MarketTradeEvent[] {
  return events.filter((event) =>
    event.id.length > 0 && event.marketId.length > 0 && event.walletAddress.length > 0 &&
    Number.isFinite(event.quantity) && event.quantity > 0 &&
    Number.isFinite(Date.parse(event.timestamp)) && event.transactionSignature.length > 0 &&
    event.source.length > 0 && event.sourceUrl.length > 0,
  ).slice().sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.id.localeCompare(b.id));
}

function assessment(subjectId: string, events: MarketTradeEvent[], score: number, evidence: RiskEvidence[], windowSeconds: number): RiskAssessment {
  const start = events.length ? Date.parse(events[0].timestamp) : null;
  const end = events.length ? Date.parse(events[events.length - 1].timestamp) : null;
  const boundedScore = Math.max(0, Math.min(MAX_SCORE, Math.round(score)));
  return {
    id: `assessment:${subjectId}:${end ?? "empty"}`,
    subjectId,
    score: boundedScore,
    classification: boundedScore >= 60 ? "high" : boundedScore >= 30 ? "medium" : "low",
    assessedAt: new Date(end ?? 0).toISOString(),
    windowStart: start === null ? null : new Date(start).toISOString(),
    windowEnd: end === null ? null : new Date(end).toISOString(),
    coverage: { events: events.length, wallets: new Set(events.map((e) => e.walletAddress)).size, windowSeconds, completeHistory: false },
    evidence,
    caveat: "This deterministic score describes observed activity in the supplied sample. It is not proof of coordination, common ownership, manipulation, or fraud.",
  };
}

function evidence(rule: RiskEvidence["rule"], observed: number, threshold: number, description: string, events: MarketTradeEvent[]): RiskEvidence {
  return { rule, observed, threshold, description, references: [...new Set(events.map((event) => event.sourceUrl))].sort() };
}

/** Explainable market and wallet scoring over an explicitly bounded event sample. */
export function analyzeMarketEvents(input: MarketTradeEvent[], now: number): MarketAnalysis[] {
  if (!Number.isFinite(now)) throw new TypeError("now must be a finite epoch timestamp in milliseconds");
  const events = validEvents(input);
  const byMarket = new Map<string, MarketTradeEvent[]>();
  for (const event of events) byMarket.set(event.marketId, [...(byMarket.get(event.marketId) ?? []), event]);

  return [...byMarket.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([marketId, marketEvents]) => {
    const windowMs = WINDOW_SECONDS * 1000;
    const current = marketEvents.filter((event) => Date.parse(event.timestamp) > now - windowMs && Date.parse(event.timestamp) <= now);
    const baseline = marketEvents.filter((event) => Date.parse(event.timestamp) > now - 2 * windowMs && Date.parse(event.timestamp) <= now - windowMs);
    const currentVolume = current.reduce((sum, event) => sum + event.quantity, 0);
    const baselineVolume = baseline.reduce((sum, event) => sum + event.quantity, 0);
    const evidenceItems: RiskEvidence[] = [];
    let score = 0;

    if (baselineVolume > 0 && currentVolume >= baselineVolume * SPIKE_MULTIPLIER && current.length > 0) {
      score += 35;
      evidenceItems.push(evidence("activity_spike", Number((currentVolume / baselineVolume).toFixed(2)), SPIKE_MULTIPLIER,
        "Observed event quantity in the current five-minute window compared with the immediately preceding five-minute window.", [...baseline, ...current]));
    }

    const walletVolumes = new Map<string, number>();
    for (const event of current) walletVolumes.set(event.walletAddress, (walletVolumes.get(event.walletAddress) ?? 0) + event.quantity);
    const topWalletVolume = Math.max(0, ...walletVolumes.values());
    const concentration = currentVolume ? topWalletVolume / currentVolume : 0;
    if (current.length > 0 && concentration >= CONCENTRATION_THRESHOLD) {
      score += 25;
      evidenceItems.push(evidence("wallet_concentration", Number(concentration.toFixed(3)), CONCENTRATION_THRESHOLD,
        "Share of observed current-window quantity attributable to the most active wallet; concentration alone does not establish intent.", current));
    }

    const recent = current.filter((event) => Date.parse(event.timestamp) > now - SYNCHRONIZED_WINDOW_SECONDS * 1000);
    const recentWallets = new Set(recent.map((event) => event.walletAddress));
    if (recentWallets.size >= 3) {
      score += 20;
      evidenceItems.push(evidence("synchronized_participation", recentWallets.size, 3,
        "Number of distinct wallets with events in the same one-minute observation window; this is a timing coincidence signal, not proof of coordination.", recent));
    }

    const walletAssessments = [...walletVolumes.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([wallet, volume]) => {
      const walletEvents = current.filter((event) => event.walletAddress === wallet);
      const walletScore = (currentVolume > 0 && volume / currentVolume >= CONCENTRATION_THRESHOLD ? 25 : 0) +
        (walletEvents.length >= 5 ? 15 : 0);
      const walletEvidence: RiskEvidence[] = [];
      if (currentVolume > 0 && volume / currentVolume >= CONCENTRATION_THRESHOLD) {
        walletEvidence.push(evidence("wallet_concentration", Number((volume / currentVolume).toFixed(3)), CONCENTRATION_THRESHOLD,
          "This wallet accounts for the stated share of quantity in the observed five-minute sample.", walletEvents));
      }
      if (walletEvents.length >= 5) {
        walletEvidence.push(evidence("synchronized_participation", walletEvents.length, 5,
          "This wallet has at least five events in the observed five-minute sample.", walletEvents));
      }
      return assessment(wallet, walletEvents, walletScore, walletEvidence, WINDOW_SECONDS);
    });

    return { marketId, assessment: assessment(marketId, current.length ? current : marketEvents, score, evidenceItems, WINDOW_SECONDS), walletAssessments };
  });
}

/** Alerts are emitted only for explicit rule evidence and a configured score threshold. */
export function shouldGenerateAlert(result: MarketAnalysis, threshold = 50): boolean {
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) throw new RangeError("threshold must be an integer from 0 to 100");
  return result.assessment.score >= threshold && result.assessment.evidence.length > 0;
}
