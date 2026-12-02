import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Keypair, PublicKey } from "@solana/web3.js";
import { decodeHex32 } from "../frontend/lib/solana/encoding";

function loadFrontendEnvironment() {
  for (const file of ["frontend/.env.local", "frontend/.env"]) {
    const path = resolve(file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

async function main() {
  loadFrontendEnvironment();
  if (process.env.CREDLAYER_E2E_ENABLE_WRITES !== "1") {
    throw new Error("Set CREDLAYER_E2E_ENABLE_WRITES=1 to explicitly enable Devnet transactions.");
  }
  if (process.env.NEXT_PUBLIC_SOLANA_NETWORK !== "devnet") {
    throw new Error("Devnet E2E writes require NEXT_PUBLIC_SOLANA_NETWORK=devnet.");
  }

  const reportPath = process.env.CREDLAYER_E2E_ASSESSMENT_REPORT?.trim();
  const alertEvidenceHash = process.env.CREDLAYER_E2E_ALERT_EVIDENCE_HASH;
  const severityText = process.env.CREDLAYER_E2E_ALERT_SEVERITY?.trim();
  const alertTypeText = process.env.CREDLAYER_E2E_ALERT_TYPE?.trim();
  const severity = severityText ? Number(severityText) : Number.NaN;
  const alertType = alertTypeText ? Number(alertTypeText) : Number.NaN;
  if (!reportPath) {
    throw new Error("Set CREDLAYER_E2E_ASSESSMENT_REPORT to a downloaded wallet assessment report JSON file.");
  }
  if (!alertEvidenceHash) {
    throw new Error("Set CREDLAYER_E2E_ALERT_EVIDENCE_HASH to a 64-character test evidence hash.");
  }
  decodeHex32(alertEvidenceHash, "Alert evidence hash");
  if (!Number.isInteger(severity) || severity < 0 || severity > 4) {
    throw new Error("Set CREDLAYER_E2E_ALERT_SEVERITY to an integer from 0 to 4.");
  }
  if (!Number.isInteger(alertType) || alertType < 0 || alertType > 4) {
    throw new Error("Set CREDLAYER_E2E_ALERT_TYPE to an integer from 0 to 4.");
  }
  const keypairPath = process.env.ANCHOR_WALLET;
  if (!keypairPath) throw new Error("Set ANCHOR_WALLET to a local Solana keypair file path.");
  const payer = Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(resolve(keypairPath), "utf8")) as number[]),
  );

  const {
    getConnection,
  } = require("../frontend/lib/solana/connection") as typeof import("../frontend/lib/solana/connection");
  const {
    verifyWalletAssessmentReport,
  } = require("../frontend/lib/risk/wallet-risk") as typeof import("../frontend/lib/risk/wallet-risk");
  const {
    verifyWalletAssessmentReportAgainstRpc,
  } = require("../frontend/lib/services/wallet-assessment-report-service") as typeof import("../frontend/lib/services/wallet-assessment-report-service");
  const {
    getProgramStatus,
  } = require("../frontend/lib/services/program-service") as typeof import("../frontend/lib/services/program-service");
  const {
    addReporter,
    initializePlatform,
    registerMarket,
    submitMarketAlert,
    submitWalletAssessment,
  } = require("../frontend/lib/services/write-service") as typeof import("../frontend/lib/services/write-service");
  const {
    getMarkets,
  } = require("../frontend/lib/services/market-service") as typeof import("../frontend/lib/services/market-service");
  const {
    getMarketAlerts,
  } = require("../frontend/lib/services/alert-service") as typeof import("../frontend/lib/services/alert-service");
  const {
    getWalletRisk,
  } = require("../frontend/lib/services/wallet-service") as typeof import("../frontend/lib/services/wallet-service");
  const {
    getReporterRecord,
  } = require("../frontend/lib/services/reporter-service") as typeof import("../frontend/lib/services/reporter-service");

  const connection = getConnection();
  const genesisHash = await connection.getGenesisHash();
  if (genesisHash !== "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG") {
    throw new Error(`RPC is not Solana Devnet (genesis hash: ${genesisHash}). No transactions were sent.`);
  }
  const assessmentReport = await verifyWalletAssessmentReport(
    JSON.parse(readFileSync(resolve(reportPath), "utf8")) as unknown,
  );
  const reportAgeMilliseconds = Date.now() - Date.parse(assessmentReport.source.retrieved_at);
  if (!Number.isFinite(reportAgeMilliseconds) || reportAgeMilliseconds > 15 * 60 * 1000 || reportAgeMilliseconds < -60_000) {
    throw new Error("The assessment report is stale or has a future retrieval timestamp. Generate a fresh report before writing.");
  }
  if (
    assessmentReport.network !== "devnet" ||
    assessmentReport.source.genesis_hash !== genesisHash ||
    assessmentReport.assessment.status !== "ASSESSED" ||
    assessmentReport.assessment.risk_score === null
  ) {
    throw new Error("The assessment report must be assessed, scored, and generated from this Devnet cluster.");
  }
  await verifyWalletAssessmentReportAgainstRpc(assessmentReport);
  const score = assessmentReport.assessment.risk_score;
  const evidenceHash = assessmentReport.evidence_hash;
  const wallet = process.env.CREDLAYER_E2E_WALLET_ADDRESS
    ? new PublicKey(process.env.CREDLAYER_E2E_WALLET_ADDRESS)
    : new PublicKey(assessmentReport.wallet_address);
  if (wallet.toBase58() !== assessmentReport.wallet_address) {
    throw new Error("CREDLAYER_E2E_WALLET_ADDRESS must match the wallet assessed in the report.");
  }
  if (wallet.equals(payer.publicKey)) {
    throw new Error("Use a separate test wallet address; the Devnet E2E must not write a test assessment for the admin wallet.");
  }

  const sendTransaction = async (
    transaction: import("@solana/web3.js").Transaction,
    txConnection: import("@solana/web3.js").Connection,
  ) => {
    transaction.partialSign(payer);
    return txConnection.sendRawTransaction(transaction.serialize());
  };
  const logWrite = (label: string, result: { signature: string; address?: string }) => {
    console.log(`${label} signature: ${result.signature}`);
    if (result.address) console.log(`${label} account: ${result.address}`);
  };

  const before = await getProgramStatus();
  if (before.status !== "available") throw new Error(before.message);
  if (!before.data.platformConfiguration) {
    if (before.data.upgradeAuthority !== payer.publicKey.toBase58()) {
      throw new Error("The local signer is not the deployed program upgrade authority; initialization was not attempted.");
    }
    const initialized = await initializePlatform(payer.publicKey, payer.publicKey, sendTransaction);
    logWrite("initialize_platform", initialized);
  } else if (
    before.data.platformConfiguration.admin !== payer.publicKey.toBase58() ||
    before.data.platformConfiguration.authority !== payer.publicKey.toBase58()
  ) {
    throw new Error("The local signer is not both platform admin and assessment authority; no test records were created.");
  }

  const runId = process.env.CREDLAYER_E2E_RUN_ID?.trim() || new Date().toISOString().replace(/[:.]/g, "-");
  const marketIdentifier = `test:CredLayer Devnet E2E:${runId}`;
  const marketName = `TEST ONLY - CredLayer Devnet E2E ${runId}`;
  const market = await registerMarket(
    payer.publicKey,
    { marketIdentifier, marketName, maximumRiskScore: 30 },
    sendTransaction,
  );
  logWrite("register_market", market);

  const reporterState = await getReporterRecord(payer.publicKey.toBase58());
  if (reporterState.status !== "available") throw new Error(reporterState.message);
  if (!reporterState.data?.active) {
    const reporter = await addReporter(payer.publicKey, payer.publicKey, sendTransaction);
    logWrite("add_reporter", reporter);
  } else {
    console.log(`Reporter already active: ${reporterState.data.address}`);
  }

  const currentStatus = await getProgramStatus();
  if (currentStatus.status !== "available" || !currentStatus.data.platformConfiguration) {
    throw new Error("Platform configuration could not be verified before test writes.");
  }
  const validitySeconds = Math.min(
    currentStatus.data.platformConfiguration.maxAttestationTtlSeconds,
    86_400,
  );
  const assessment = await submitWalletAssessment(
    payer.publicKey,
    {
      walletAddress: wallet.toBase58(),
      riskScore: score,
      evidenceHash,
      expiresAt: Math.floor(Date.now() / 1000) + validitySeconds,
    },
    sendTransaction,
  );
  logWrite("submit_wallet_attestation", assessment);

  const alertId = BigInt(Date.now());
  const alert = await submitMarketAlert(
    payer.publicKey,
    {
      marketId: market.record.marketId,
      alertId: alertId.toString(),
      severity,
      alertType,
      evidenceHash: alertEvidenceHash,
    },
    sendTransaction,
  );
  logWrite("submit_market_alert", alert);

  const [markets, alerts, walletAssessment] = await Promise.all([
    getMarkets(),
    getMarketAlerts(),
    getWalletRisk(wallet.toBase58()),
  ]);
  if (
    markets.status !== "available" ||
    alerts.status !== "available" ||
    walletAssessment.status !== "available"
  ) {
    throw new Error("Read-back services did not return available data after the confirmed writes.");
  }
  const verifiedMarket = markets.data.find((item: { address: string }) => item.address === market.address);
  const verifiedAlert = alerts.data.find((item: { address: string }) => item.address === alert.address);
  if (!verifiedMarket || !verifiedAlert || !walletAssessment.data) {
    throw new Error("One or more confirmed test accounts were missing from the Devnet read-back.");
  }

  console.log("Devnet E2E read-back verified:");
  console.log(`Assessment risk score: ${score} (${assessmentReport.assessment.classification})`);
  console.log(`Assessment evidence hash: ${evidenceHash}`);
  console.log(JSON.stringify({
    programId: before.data.programId,
    testWallet: wallet.toBase58(),
    market: verifiedMarket,
    attestation: walletAssessment.data,
    alert: verifiedAlert,
  }, null, 2));
  console.log("The dashboard can be refreshed to read these confirmed Devnet accounts.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
