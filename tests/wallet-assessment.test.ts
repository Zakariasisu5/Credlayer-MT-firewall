import { assert } from "chai";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import {
  verifyWalletAssessmentReport,
  hashWalletAssessmentReport,
  scoreWalletTransactions,
  type WalletTransactionRecord,
  type WalletTransactionReport,
} from "../frontend/lib/risk/wallet-risk";

const walletAddress = "Ge2UZkH7nEixWuM8YU7WSa4SjHYuKyEjrk5yRYfwVCAb";
const firstRecipient = new PublicKey(new Uint8Array(32).fill(1)).toBase58();
const secondRecipient = new PublicKey(new Uint8Array(32).fill(2)).toBase58();
const assessedAt = "2026-12-02T21:00:00.000Z";
const now = Math.floor(Date.parse(assessedAt) / 1000);

function transaction(
  signature: string,
  blockTime: number,
  success: boolean,
  recipients: string[] = [],
): WalletTransactionRecord {
  return {
    signature,
    block_time: blockTime,
    slot: blockTime,
    success,
    fee_lamports: 5000,
    account_keys: [walletAddress, ...recipients],
    instructions: recipients.map((destination) => ({
      program_id: SystemProgram.programId.toBase58(),
      program: "system",
      parsed: {
        type: "transfer",
        info: { source: walletAddress, destination, lamports: 1000 },
      },
    })),
  };
}

function completeReport(): WalletTransactionReport {
  const baseline = Array.from({ length: 4 }, (_, index) =>
    transaction(`fixture-baseline-${index}`, now - 30 * 60 * 60 - index * 60, true),
  );
  const current = Array.from({ length: 15 }, (_, index) => {
    const blockTime = index < 11
      ? now - 260 + index * 20
      : now - (index - 9) * 60 * 60;
    const success = index < 10;
    const recipients = success
      ? index < 2 ? [firstRecipient, secondRecipient] : [firstRecipient]
      : [];
    return transaction(`fixture-current-${index}`, blockTime, success, recipients);
  });
  return {
    schema_version: "1.0",
    network: "devnet",
    wallet_address: walletAddress,
    source: {
      provider: "solana-json-rpc",
      retrieved_at: assessedAt,
      genesis_hash: "EtWTRABZaY6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
    },
    coverage: {
      transactions_requested: 50,
      transactions_retrieved: baseline.length + current.length,
      oldest_transaction: new Date(Math.min(...baseline.map((item) => item.block_time!)) * 1000).toISOString(),
      newest_transaction: assessedAt,
      complete: false,
      current_window_complete: true,
      baseline_window_complete: true,
    },
    transactions: [...current, ...baseline],
  };
}

describe("wallet transaction assessment engine", () => {
  it("applies the approved weighted rules deterministically to source transaction records", () => {
    const report = completeReport();
    const assessment = scoreWalletTransactions(report);

    assert.equal(assessment.status, "ASSESSED");
    assert.equal(assessment.risk_score, 100);
    assert.equal(assessment.classification, "High Risk");
    assert.deepEqual(
      assessment.rules.filter((item) => item.status === "triggered").map((item) => item.weight),
      [20, 20, 25, 15, 10, 10],
    );
    assert.deepEqual(assessment, scoreWalletTransactions(report));
  });

  it("returns insufficient evidence instead of a low score for incomplete coverage", () => {
    const report = completeReport();
    report.coverage.baseline_window_complete = false;
    const assessment = scoreWalletTransactions(report);

    assert.equal(assessment.status, "INSUFFICIENT_EVIDENCE");
    assert.isNull(assessment.risk_score);
    assert.isNull(assessment.classification);
    assert.isNotEmpty(assessment.insufficient_reasons);
  });

  it("hashes the complete assessment report deterministically", async () => {
    const report = completeReport();
    const assessment = scoreWalletTransactions(report);
    const first = await hashWalletAssessmentReport(report, assessment);
    const second = await hashWalletAssessmentReport(report, assessment);

    assert.equal(first, second);
    assert.match(first, /^[\da-f]{64}$/);

    const changedReport: WalletTransactionReport = {
      ...report,
      coverage: {
        ...report.coverage,
        transactions_retrieved: report.transactions.length - 1,
      },
      transactions: report.transactions.slice(1),
    };
    const changedAssessment = scoreWalletTransactions(changedReport);
    assert.notEqual(first, await hashWalletAssessmentReport(changedReport, changedAssessment));
  });

  it("re-scores and verifies exported report hashes before accepting a report", async () => {
    const report = completeReport();
    const assessment = scoreWalletTransactions(report);
    const evidenceHash = await hashWalletAssessmentReport(report, assessment);
    const exportedReport = { ...report, assessment, evidence_hash: evidenceHash };

    const verified = await verifyWalletAssessmentReport(exportedReport);
    assert.equal(verified.assessment.status, "ASSESSED");
    assert.equal(verified.assessment.risk_score, assessment.risk_score);
    assert.equal(verified.evidence_hash, evidenceHash);

    const alteredReport = {
      ...exportedReport,
      transactions: exportedReport.transactions.map((item, index) =>
        index === 0 ? { ...item, fee_lamports: item.fee_lamports + 1 } : item,
      ),
    };
    let rejectedAlteredReport = false;
    try {
      await verifyWalletAssessmentReport(alteredReport);
    } catch (error) {
      rejectedAlteredReport = error instanceof Error && error.message.includes("SHA-256 hash does not match");
    }
    assert.isTrue(rejectedAlteredReport, "edited transaction evidence must invalidate the report hash");
  });
});
