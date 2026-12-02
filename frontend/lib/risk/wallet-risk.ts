import { SystemProgram } from "@solana/web3.js";

export const WALLET_RISK_ENGINE_VERSION = "1.0.0";
export const WALLET_OBSERVATION_WINDOW_SECONDS = 24 * 60 * 60;

const BASELINE_WINDOW_SECONDS = WALLET_OBSERVATION_WINDOW_SECONDS;
const BURST_WINDOW_SECONDS = 5 * 60;
const MINIMUM_TRANSACTION_SAMPLE = 10;
const SYSTEM_PROGRAM_ID = SystemProgram.programId.toBase58();

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface WalletTransactionInstruction {
  program_id: string;
  program?: string;
  parsed?: JsonValue;
  data?: string;
  accounts?: string[];
  inner_instruction?: boolean;
}

export interface WalletTransactionRecord {
  signature: string;
  block_time: number | null;
  slot: number;
  success: boolean;
  fee_lamports: number;
  account_keys: string[];
  instructions: WalletTransactionInstruction[];
}

export interface WalletTransactionReport {
  schema_version: "1.0";
  network: string;
  wallet_address: string;
  source: {
    provider: "solana-json-rpc";
    retrieved_at: string;
    genesis_hash: string;
  };
  coverage: {
    transactions_requested: number;
    transactions_retrieved: number;
    oldest_transaction: string | null;
    newest_transaction: string | null;
    complete: false;
    current_window_complete: boolean;
    baseline_window_complete: boolean;
  };
  transactions: WalletTransactionRecord[];
}

export type WalletRiskRuleId =
  | "transaction_frequency_anomaly"
  | "repeated_account_interactions"
  | "shared_funding_pattern"
  | "unusual_transaction_timing"
  | "failed_transaction_pattern"
  | "account_interaction_concentration";

export interface WalletRiskRuleResult {
  rule_id: WalletRiskRuleId;
  weight: number;
  status: "triggered" | "not_triggered" | "insufficient_evidence";
  observed: number | null;
  threshold: string;
  supporting_signatures: string[];
  explanation: string;
  limitation?: string;
}

export interface WalletRiskEngineResult {
  status: "ASSESSED" | "INSUFFICIENT_EVIDENCE";
  risk_score: number | null;
  classification: "Low Risk" | "Medium Risk" | "High Risk" | null;
  assessed_at: string;
  engine_version: string;
  observation_window_seconds: number;
  rules: WalletRiskRuleResult[];
  insufficient_reasons: string[];
  caveat: string;
}

export interface WalletAssessmentReport extends WalletTransactionReport {
  assessment: WalletRiskEngineResult;
  evidence_hash: string;
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new Error("Assessment report contains a non-finite number.");
    }
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new Error("Assessment report contains a non-JSON value.");
    return encoded;
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    return `{${Object.keys(value).sort().map(
      (key) => `${JSON.stringify(key)}:${canonicalJson(Reflect.get(value, key))}`,
    ).join(",")}}`;
  }
  throw new Error("Assessment report contains a non-JSON value.");
}

export function canonicalizeWalletAssessmentValue(value: unknown): string {
  return canonicalJson(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item): item is string => typeof item === "string");
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) return true;
  if (Array.isArray(value)) return value.every(isJsonValue);
  return isRecord(value) && Object.values(value).every(isJsonValue);
}

function parseTransactionInstruction(value: unknown): WalletTransactionInstruction {
  if (!isRecord(value) || typeof value.program_id !== "string") {
    throw new Error("Assessment report contains a malformed instruction record.");
  }
  if (value.program !== undefined && typeof value.program !== "string") {
    throw new Error("Assessment report contains an invalid parsed program name.");
  }
  if (value.parsed !== undefined && !isJsonValue(value.parsed)) {
    throw new Error("Assessment report contains invalid parsed instruction data.");
  }
  if (value.data !== undefined && typeof value.data !== "string") {
    throw new Error("Assessment report contains invalid instruction data.");
  }
  if (value.accounts !== undefined && !isStringArray(value.accounts)) {
    throw new Error("Assessment report contains invalid instruction accounts.");
  }
  if (value.inner_instruction !== undefined && typeof value.inner_instruction !== "boolean") {
    throw new Error("Assessment report contains an invalid inner-instruction marker.");
  }
  return {
    program_id: value.program_id,
    ...(typeof value.program === "string" ? { program: value.program } : {}),
    ...(isJsonValue(value.parsed) ? { parsed: value.parsed } : {}),
    ...(typeof value.data === "string" ? { data: value.data } : {}),
    ...(isStringArray(value.accounts)
      ? { accounts: value.accounts }
      : {}),
    ...(typeof value.inner_instruction === "boolean" ? { inner_instruction: value.inner_instruction } : {}),
  };
}

function parseTransactionRecord(value: unknown): WalletTransactionRecord {
  if (!isRecord(value) || !isStringArray(value.account_keys) || !Array.isArray(value.instructions)) {
    throw new Error("Assessment report contains a malformed transaction record.");
  }
  const blockTime = value.block_time;
  const slot = value.slot;
  const feeLamports = value.fee_lamports;
  const accountKeys = value.account_keys;
  if (
    typeof value.signature !== "string" ||
    !(blockTime === null || (typeof blockTime === "number" && Number.isSafeInteger(blockTime))) ||
    typeof slot !== "number" ||
    !Number.isSafeInteger(slot) ||
    typeof value.success !== "boolean" ||
    typeof feeLamports !== "number" ||
    !Number.isSafeInteger(feeLamports)
  ) {
    throw new Error("Assessment report contains invalid transaction fields.");
  }
  return {
    signature: value.signature,
    block_time: blockTime,
    slot,
    success: value.success,
    fee_lamports: feeLamports,
    account_keys: accountKeys,
    instructions: value.instructions.map(parseTransactionInstruction),
  };
}

export async function hashWalletAssessmentReport(
  report: WalletTransactionReport,
  assessment: WalletRiskEngineResult,
): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure SHA-256 hashing is not available in this browser context.");
  }
  const bytes = new TextEncoder().encode(canonicalJson({ ...report, assessment }));
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyWalletAssessmentReport(value: unknown): Promise<WalletAssessmentReport> {
  if (!isRecord(value) || !isRecord(value.source) || !isRecord(value.coverage)) {
    throw new Error("The assessment report does not match the CredLayer wallet report format.");
  }
  const { source, coverage } = value;
  if (
    value.schema_version !== "1.0" ||
    typeof value.network !== "string" ||
    typeof value.wallet_address !== "string" ||
    source.provider !== "solana-json-rpc" ||
    typeof source.retrieved_at !== "string" ||
    typeof source.genesis_hash !== "string" ||
    !Number.isSafeInteger(coverage.transactions_requested) ||
    !Number.isSafeInteger(coverage.transactions_retrieved) ||
    !(coverage.oldest_transaction === null || typeof coverage.oldest_transaction === "string") ||
    !(coverage.newest_transaction === null || typeof coverage.newest_transaction === "string") ||
    coverage.complete !== false ||
    typeof coverage.current_window_complete !== "boolean" ||
    typeof coverage.baseline_window_complete !== "boolean" ||
    !Array.isArray(value.transactions) ||
    !isRecord(value.assessment) ||
    typeof value.evidence_hash !== "string" ||
    !/^[\da-f]{64}$/i.test(value.evidence_hash)
  ) {
    throw new Error("The assessment report contains missing or invalid fields.");
  }
  if (value.transactions_retrieved !== undefined) {
    throw new Error("The assessment report has an unexpected top-level transaction count.");
  }
  const report: WalletTransactionReport = {
    schema_version: "1.0",
    network: value.network,
    wallet_address: value.wallet_address,
    source: {
      provider: "solana-json-rpc",
      retrieved_at: source.retrieved_at,
      genesis_hash: source.genesis_hash,
    },
    coverage: {
      transactions_requested: coverage.transactions_requested as number,
      transactions_retrieved: coverage.transactions_retrieved as number,
      oldest_transaction: coverage.oldest_transaction,
      newest_transaction: coverage.newest_transaction,
      complete: false,
      current_window_complete: coverage.current_window_complete,
      baseline_window_complete: coverage.baseline_window_complete,
    },
    transactions: value.transactions.map(parseTransactionRecord),
  };
  const assessment = scoreWalletTransactions(report);
  if (!isJsonValue(value.assessment) || canonicalJson(value.assessment) !== canonicalJson(assessment)) {
    throw new Error("The assessment score or evidence does not match this engine version and transaction report.");
  }
  const evidenceHash = await hashWalletAssessmentReport(report, assessment);
  if (evidenceHash !== value.evidence_hash.toLowerCase()) {
    throw new Error("The assessment report SHA-256 hash does not match its contents.");
  }
  return { ...report, assessment, evidence_hash: evidenceHash };
}

interface DirectTransferInteraction {
  signature: string;
  counterparty: string;
  direction: "inbound" | "outbound";
  block_time: number;
}

function transferInfo(instruction: WalletTransactionInstruction): {
  source: string;
  destination: string;
} | null {
  if (instruction.program_id !== SYSTEM_PROGRAM_ID || instruction.program !== "system") {
    return null;
  }
  if (!isRecord(instruction.parsed) || instruction.parsed.type !== "transfer") {
    return null;
  }
  const info = instruction.parsed.info;
  if (!isRecord(info) || typeof info.source !== "string" || typeof info.destination !== "string") {
    return null;
  }
  return { source: info.source, destination: info.destination };
}

function directInteractions(
  transactions: WalletTransactionRecord[],
  walletAddress: string,
): DirectTransferInteraction[] {
  const interactions: DirectTransferInteraction[] = [];
  for (const transaction of transactions) {
    if (!transaction.success || transaction.block_time === null) continue;
    const seen = new Set<string>();
    for (const instruction of transaction.instructions) {
      const transfer = transferInfo(instruction);
      if (!transfer) continue;
      const direction = transfer.source === walletAddress
        ? "outbound"
        : transfer.destination === walletAddress
          ? "inbound"
          : null;
      const counterparty = direction === "outbound"
        ? transfer.destination
        : direction === "inbound"
          ? transfer.source
          : null;
      if (!direction || !counterparty || counterparty === walletAddress || seen.has(`${direction}:${counterparty}`)) {
        continue;
      }
      seen.add(`${direction}:${counterparty}`);
      interactions.push({
        signature: transaction.signature,
        counterparty,
        direction,
        block_time: transaction.block_time,
      });
    }
  }
  return interactions;
}

function rule(
  ruleId: WalletRiskRuleId,
  weight: number,
  status: WalletRiskRuleResult["status"],
  observed: number | null,
  threshold: string,
  supportingSignatures: string[],
  explanation: string,
  limitation?: string,
): WalletRiskRuleResult {
  return {
    rule_id: ruleId,
    weight,
    status,
    observed,
    threshold,
    supporting_signatures: [...new Set(supportingSignatures)].sort(),
    explanation,
    ...(limitation ? { limitation } : {}),
  };
}

function insufficiency(
  ruleId: WalletRiskRuleId,
  weight: number,
  threshold: string,
  reason: string,
  observed: number | null = null,
): WalletRiskRuleResult {
  return rule(ruleId, weight, "insufficient_evidence", observed, threshold, [], reason);
}

function epochSeconds(value: string): number {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw new TypeError("Assessment report retrieved_at must be a valid ISO timestamp.");
  }
  return Math.floor(timestamp / 1000);
}

function validateReport(report: WalletTransactionReport): void {
  if (report.coverage.transactions_retrieved !== report.transactions.length) {
    throw new Error("Assessment report transaction coverage does not match its transaction records.");
  }
  if (!Number.isInteger(report.coverage.transactions_requested) || report.coverage.transactions_requested < 1) {
    throw new Error("Assessment report requested transaction count is invalid.");
  }
  if (!report.wallet_address || !report.network || !report.source.genesis_hash) {
    throw new Error("Assessment report is missing its wallet, network, or genesis hash.");
  }
  const signatures = new Set<string>();
  for (const transaction of report.transactions) {
    if (
      !transaction.signature ||
      signatures.has(transaction.signature) ||
      !Number.isSafeInteger(transaction.slot) ||
      !Number.isSafeInteger(transaction.fee_lamports) ||
      transaction.fee_lamports < 0
    ) {
      throw new Error("Assessment report contains a duplicate or malformed transaction record.");
    }
    if (transaction.block_time !== null && !Number.isSafeInteger(transaction.block_time)) {
      throw new Error("Assessment report contains an invalid transaction block time.");
    }
    signatures.add(transaction.signature);
  }
}

export function scoreWalletTransactions(report: WalletTransactionReport): WalletRiskEngineResult {
  validateReport(report);
  const assessedAt = report.source.retrieved_at;
  const now = epochSeconds(assessedAt);
  const currentStart = now - WALLET_OBSERVATION_WINDOW_SECONDS;
  const baselineStart = currentStart - BASELINE_WINDOW_SECONDS;
  const timestamped = report.transactions.filter((transaction) => transaction.block_time !== null);
  const current = timestamped.filter(
    (transaction) => transaction.block_time! >= currentStart && transaction.block_time! <= now,
  );
  const baseline = timestamped.filter(
    (transaction) => transaction.block_time! >= baselineStart && transaction.block_time! < currentStart,
  );
  const currentCovered = report.coverage.current_window_complete &&
    timestamped.length === report.transactions.length;
  const baselineCovered = report.coverage.baseline_window_complete &&
    timestamped.length === report.transactions.length;
  const interactions = directInteractions(current, report.wallet_address);
  const rules: WalletRiskRuleResult[] = [];

  if (!currentCovered || !baselineCovered || current.length < MINIMUM_TRANSACTION_SAMPLE || baseline.length === 0) {
    rules.push(insufficiency(
      "transaction_frequency_anomaly",
      20,
      "More than 3x the preceding 24-hour transaction count",
      "A complete 48-hour transaction sample with a non-empty baseline is required to evaluate frequency.",
      current.length,
    ));
  } else {
    const ratio = current.length / baseline.length;
    const references = [...current, ...baseline].map((transaction) => transaction.signature);
    rules.push(rule(
      "transaction_frequency_anomaly",
      20,
      ratio > 3 ? "triggered" : "not_triggered",
      Number(ratio.toFixed(3)),
      "> 3.0x the preceding 24-hour baseline",
      references,
      `Observed ${current.length} transactions in the current 24-hour window and ${baseline.length} in the preceding 24 hours.`,
    ));
  }

  if (!currentCovered || current.length < MINIMUM_TRANSACTION_SAMPLE || interactions.length < MINIMUM_TRANSACTION_SAMPLE) {
    rules.push(insufficiency(
      "repeated_account_interactions",
      20,
      "At least 10 direct interactions with the same counterparty in 24 hours",
      "At least 10 current-window transactions and 10 identifiable direct SOL-transfer interactions are required.",
      interactions.length,
    ));
  } else {
    const counts = new Map<string, DirectTransferInteraction[]>();
    for (const interaction of interactions) {
      counts.set(interaction.counterparty, [...(counts.get(interaction.counterparty) ?? []), interaction]);
    }
    const repeated = [...counts.values()].sort((a, b) => b.length - a.length || a[0].counterparty.localeCompare(b[0].counterparty))[0];
    rules.push(rule(
      "repeated_account_interactions",
      20,
      repeated.length >= 10 ? "triggered" : "not_triggered",
      repeated.length,
      "At least 10 transactions with one counterparty in 24 hours",
      repeated.map((interaction) => interaction.signature),
      `Highest observed direct SOL-transfer interaction count with one counterparty: ${repeated.length}.`,
      "Counterparties are identified only from parsed native SOL transfers; token-account and program-specific relationships are not inferred.",
    ));
  }

  if (!currentCovered || current.length < MINIMUM_TRANSACTION_SAMPLE) {
    rules.push(insufficiency(
      "shared_funding_pattern",
      25,
      "One source wallet sends SOL to at least 2 distinct wallets in 24 hours",
      "A complete current 24-hour sample with at least 10 transactions is required.",
      current.length,
    ));
  } else {
    const outgoing = interactions.filter((interaction) => interaction.direction === "outbound");
    const recipients = new Set(outgoing.map((interaction) => interaction.counterparty));
    const triggered = recipients.size >= 2;
    rules.push(rule(
      "shared_funding_pattern",
      25,
      triggered ? "triggered" : "not_triggered",
      recipients.size,
      "At least 2 distinct recipients of direct SOL transfers from this wallet in 24 hours",
      triggered ? outgoing.map((interaction) => interaction.signature) : [],
      `Observed ${recipients.size} distinct direct SOL-transfer recipients funded by this wallet in the current 24-hour window.`,
      "This report can observe transfers sent by the assessed wallet, not all other wallets funded by the same upstream source.",
    ));
  }

  if (!currentCovered || current.length < MINIMUM_TRANSACTION_SAMPLE) {
    rules.push(insufficiency(
      "unusual_transaction_timing",
      15,
      "At least 70% of current-window transactions in a rolling 5-minute window",
      "At least 10 timestamped transactions and complete current-window coverage are required.",
      current.length,
    ));
  } else {
    const ordered = current.slice().sort((a, b) => a.block_time! - b.block_time!);
    let bestStart = 0;
    let bestEnd = 0;
    let start = 0;
    for (let end = 0; end < ordered.length; end += 1) {
      while (ordered[end].block_time! - ordered[start].block_time! > BURST_WINDOW_SECONDS) start += 1;
      if (end - start > bestEnd - bestStart) {
        bestStart = start;
        bestEnd = end;
      }
    }
    const windowTransactions = ordered.slice(bestStart, bestEnd + 1);
    const concentration = windowTransactions.length / current.length;
    rules.push(rule(
      "unusual_transaction_timing",
      15,
      concentration >= 0.7 ? "triggered" : "not_triggered",
      Number(concentration.toFixed(3)),
      "At least 70% within a rolling 5-minute window",
      concentration >= 0.7 ? windowTransactions.map((transaction) => transaction.signature) : [],
      `${windowTransactions.length} of ${current.length} current-window transactions fall within the busiest rolling 5-minute period.`,
    ));
  }

  if (!currentCovered || current.length < MINIMUM_TRANSACTION_SAMPLE) {
    rules.push(insufficiency(
      "failed_transaction_pattern",
      10,
      "At least 30% failed across at least 10 current-window transactions",
      "At least 10 transactions and complete current-window coverage are required.",
      current.length,
    ));
  } else {
    const failed = current.filter((transaction) => !transaction.success);
    const failureRate = failed.length / current.length;
    rules.push(rule(
      "failed_transaction_pattern",
      10,
      failureRate >= 0.3 ? "triggered" : "not_triggered",
      Number(failureRate.toFixed(3)),
      "At least 30% failed across 10 or more transactions",
      failed.map((transaction) => transaction.signature),
      `Observed ${failed.length} failed transactions out of ${current.length} in the current 24-hour window.`,
    ));
  }

  if (!currentCovered || current.length < MINIMUM_TRANSACTION_SAMPLE || interactions.length < MINIMUM_TRANSACTION_SAMPLE) {
    rules.push(insufficiency(
      "account_interaction_concentration",
      10,
      "At least 70% of 10 or more direct interactions involve no more than 2 counterparties",
      "At least 10 current-window transactions and 10 identifiable direct SOL-transfer interactions are required.",
      interactions.length,
    ));
  } else {
    const counts = new Map<string, DirectTransferInteraction[]>();
    for (const interaction of interactions) {
      counts.set(interaction.counterparty, [...(counts.get(interaction.counterparty) ?? []), interaction]);
    }
    const topTwo = [...counts.entries()]
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .slice(0, 2);
    const concentration = topTwo.reduce((sum, [, items]) => sum + items.length, 0) / interactions.length;
    rules.push(rule(
      "account_interaction_concentration",
      10,
      concentration >= 0.7 ? "triggered" : "not_triggered",
      Number(concentration.toFixed(3)),
      "At least 70% of interactions with no more than 2 counterparties",
      concentration >= 0.7 ? topTwo.flatMap(([, items]) => items.map((item) => item.signature)) : [],
      `${topTwo.reduce((sum, [, items]) => sum + items.length, 0)} of ${interactions.length} observed direct SOL-transfer interactions involve the top two counterparties.`,
      "Interactions are limited to parsed native SOL transfers; other program and token-account relationships are not inferred.",
    ));
  }

  const insufficientReasons = rules
    .filter((item) => item.status === "insufficient_evidence")
    .map((item) => `${item.rule_id}: ${item.explanation}`);
  const status = insufficientReasons.length === 0 ? "ASSESSED" : "INSUFFICIENT_EVIDENCE";
  const score = status === "ASSESSED"
    ? rules.filter((item) => item.status === "triggered").reduce((sum, item) => sum + item.weight, 0)
    : null;

  return {
    status,
    risk_score: score,
    classification: score === null
      ? null
      : score >= 60
        ? "High Risk"
        : score >= 30
          ? "Medium Risk"
          : "Low Risk",
    assessed_at: assessedAt,
    engine_version: WALLET_RISK_ENGINE_VERSION,
    observation_window_seconds: WALLET_OBSERVATION_WINDOW_SECONDS,
    rules,
    insufficient_reasons: insufficientReasons,
    caveat: "Initial heuristic screening only; not statistically validated and not proof of fraud, coordination, or common ownership. Direct counterparty analysis is limited to parsed native SOL transfers.",
  };
}
