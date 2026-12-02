import { PublicKey } from "@solana/web3.js";
import { getConnection } from "../solana/connection";
import { SOLANA_NETWORK } from "../solana/constants";
import type {
  JsonValue,
  WalletAssessmentReport,
  WalletTransactionInstruction,
  WalletTransactionRecord,
  WalletTransactionReport,
} from "../risk/wallet-risk";
import {
  canonicalizeWalletAssessmentValue,
  hashWalletAssessmentReport,
  scoreWalletTransactions,
} from "../risk/wallet-risk";

const TRANSACTION_LIMIT = 50;
const REPORT_WINDOW_SECONDS = 48 * 60 * 60;

const EXPECTED_GENESIS_HASH: Partial<Record<typeof SOLANA_NETWORK, string>> = {
  devnet: "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
  "mainnet-beta": "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
  testnet: "4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY",
};

function toJsonValue(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("RPC returned a non-finite instruction value.");
    return value;
  }
  if (typeof value === "bigint") return value.toString();
  if (value instanceof PublicKey) return value.toBase58();
  if (Array.isArray(value)) return value.map(toJsonValue);
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const result: Record<string, JsonValue> = {};
    for (const [key, nestedValue] of Object.entries(record)) {
      if (nestedValue === undefined) continue;
      result[key] = toJsonValue(nestedValue);
    }
    return result;
  }
  throw new Error("RPC returned an instruction value that cannot be represented in the assessment report.");
}

function toReportInstruction(
  instruction: import("@solana/web3.js").ParsedInstruction | import("@solana/web3.js").PartiallyDecodedInstruction,
  innerInstruction: boolean,
): WalletTransactionInstruction & { inner_instruction?: boolean } {
  const result: WalletTransactionInstruction & { inner_instruction?: boolean } = {
    program_id: instruction.programId.toBase58(),
  };
  if ("program" in instruction) result.program = instruction.program;
  if ("parsed" in instruction) result.parsed = toJsonValue(instruction.parsed);
  if ("data" in instruction) result.data = instruction.data;
  if ("accounts" in instruction) result.accounts = instruction.accounts.map((account) => account.toBase58());
  if (innerInstruction) result.inner_instruction = true;
  return result;
}

export async function generateWalletAssessmentReport(
  walletAddress: string,
): Promise<WalletAssessmentReport> {
  const wallet = new PublicKey(walletAddress);
  const connection = getConnection();
  const genesisHash = await connection.getGenesisHash();
  const expectedGenesisHash = EXPECTED_GENESIS_HASH[SOLANA_NETWORK];
  if (expectedGenesisHash && genesisHash !== expectedGenesisHash) {
    throw new Error(
      `The configured RPC is not connected to ${SOLANA_NETWORK}. No wallet assessment report was generated.`,
    );
  }

  const signatures = await connection.getSignaturesForAddress(wallet, { limit: TRANSACTION_LIMIT });
  const parsedTransactions = signatures.length
    ? await connection.getParsedTransactions(
      signatures.map(({ signature }) => signature),
      { commitment: "confirmed", maxSupportedTransactionVersion: 0 },
    )
    : [];
  const transactions: WalletTransactionRecord[] = [];

  for (let index = 0; index < signatures.length; index += 1) {
    const signature = signatures[index];
    const transaction = parsedTransactions[index];
    if (!transaction?.meta) continue;
    const instructions = transaction.transaction.message.instructions.map(
      (instruction) => toReportInstruction(instruction, false),
    );
    for (const inner of transaction.meta.innerInstructions ?? []) {
      instructions.push(
        ...inner.instructions.map((instruction) => toReportInstruction(instruction, true)),
      );
    }
    transactions.push({
      signature: signature.signature,
      block_time: signature.blockTime ?? transaction.blockTime ?? null,
      slot: signature.slot,
      success: signature.err === null && transaction.meta.err === null,
      fee_lamports: transaction.meta.fee,
      account_keys: transaction.transaction.message.accountKeys.map((account) => account.pubkey.toBase58()),
      instructions,
    });
  }

  const retrievedAt = new Date().toISOString();
  const nowSeconds = Math.floor(Date.parse(retrievedAt) / 1000);
  const timestamps = transactions
    .map((transaction) => transaction.block_time)
    .filter((timestamp): timestamp is number => timestamp !== null);
  const oldest = timestamps.length ? Math.min(...timestamps) : null;
  const newest = timestamps.length ? Math.max(...timestamps) : null;
  const allSignaturesParsed = transactions.length === signatures.length &&
    transactions.every((transaction) => transaction.block_time !== null);
  const queryCoversBaseline = signatures.length < TRANSACTION_LIMIT ||
    (oldest !== null && oldest <= nowSeconds - REPORT_WINDOW_SECONDS);
  const windowCoverageComplete = allSignaturesParsed && queryCoversBaseline;
  const transactionReport: WalletTransactionReport = {
    schema_version: "1.0",
    network: SOLANA_NETWORK,
    wallet_address: wallet.toBase58(),
    source: {
      provider: "solana-json-rpc",
      retrieved_at: retrievedAt,
      genesis_hash: genesisHash,
    },
    coverage: {
      transactions_requested: TRANSACTION_LIMIT,
      transactions_retrieved: transactions.length,
      oldest_transaction: oldest === null ? null : new Date(oldest * 1000).toISOString(),
      newest_transaction: newest === null ? null : new Date(newest * 1000).toISOString(),
      complete: false,
      current_window_complete: windowCoverageComplete,
      baseline_window_complete: windowCoverageComplete,
    },
    transactions,
  };
  const assessment = scoreWalletTransactions(transactionReport);
  const evidenceHash = await hashWalletAssessmentReport(transactionReport, assessment);
  const reportWithoutHash = { ...transactionReport, assessment };
  return { ...reportWithoutHash, evidence_hash: evidenceHash };
}

export async function verifyWalletAssessmentReportAgainstRpc(
  report: WalletAssessmentReport,
): Promise<void> {
  const currentReport = await generateWalletAssessmentReport(report.wallet_address);
  if (
    report.network !== currentReport.network ||
    report.source.genesis_hash !== currentReport.source.genesis_hash ||
    canonicalizeWalletAssessmentValue(report.transactions) !==
      canonicalizeWalletAssessmentValue(currentReport.transactions) ||
    report.coverage.transactions_requested !== currentReport.coverage.transactions_requested ||
    report.coverage.transactions_retrieved !== currentReport.coverage.transactions_retrieved ||
    report.coverage.oldest_transaction !== currentReport.coverage.oldest_transaction ||
    report.coverage.newest_transaction !== currentReport.coverage.newest_transaction ||
    report.coverage.current_window_complete !== currentReport.coverage.current_window_complete ||
    report.coverage.baseline_window_complete !== currentReport.coverage.baseline_window_complete
  ) {
    throw new Error(
      "The report's transaction observations or coverage no longer match the latest configured Solana RPC data.",
    );
  }
}
