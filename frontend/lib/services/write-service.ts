import {
  PublicKey,
  Transaction,
  type Connection,
  type TransactionInstruction,
} from "@solana/web3.js";
import {
  decodeMarketAccount,
  decodeMarketAlert,
  decodePlatformConfiguration,
  decodeReporterAccount,
  decodeWalletAttestation,
  fetchAccountInfo,
  fetchDecodedAccount,
} from "../solana/accounts";
import { getConnection } from "../solana/connection";
import { decodeHex32, hashLabel } from "../solana/encoding";
import {
  deriveMarketAddress,
  deriveMarketAlertAddress,
  derivePlatformConfigAddress,
  deriveProgramDataAddress,
  deriveReporterAddress,
  deriveWalletAttestationAddress,
  requireProgramId,
} from "../solana/program";
import {
  addReporterInstruction,
  initializePlatformInstruction,
  registerMarketInstruction,
  setReporterActiveInstruction,
  submitMarketAlertInstruction,
  submitWalletAttestationInstruction,
  updateAlertStatusInstruction,
  updateWalletAttestationInstruction,
} from "../solana/instructions";
import type {
  MarketAlertRecord,
  MarketRecord,
  PlatformConfigurationRecord,
  ReporterRecord,
  WalletRiskAssessment,
} from "../solana/types";
import { getProgramStatus } from "./program-service";

export type WalletTransactionSender = (
  transaction: Transaction,
  connection: Connection,
) => Promise<string>;

export interface WriteResult<T> {
  signature: string;
  address?: string;
  record: T;
}

function requireAvailableProgram(
  status: Awaited<ReturnType<typeof getProgramStatus>>,
) {
  if (status.status !== "available") {
    throw new Error(status.message);
  }
  return status.data;
}

async function requireInitializedPlatform(): Promise<{
  programId: PublicKey;
  configuration: PlatformConfigurationRecord;
}> {
  const status = requireAvailableProgram(await getProgramStatus());
  if (!status.platformConfiguration) {
    throw new Error("Platform is not initialized. Initialization requires the deployed program upgrade authority.");
  }
  if (!status.platformConfiguration.initialized) {
    throw new Error("The on-chain platform configuration is not initialized.");
  }
  if (status.platformConfiguration.paused) {
    throw new Error("CredLayer is paused; the program rejects write instructions.");
  }
  return {
    programId: requireProgramId(),
    configuration: status.platformConfiguration,
  };
}

function requireAuthorizedSigner(actual: PublicKey, expected: string, role: string): void {
  if (actual.toBase58() !== expected) {
    throw new Error(`Unauthorized signer: connect the configured ${role} wallet.`);
  }
}

function getWriteError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  if (/user rejected|rejected the request|declined|cancelled|canceled/i.test(message)) {
    return new Error("Transaction was rejected in the wallet.");
  }
  if (/Unauthorized|has_one|custom program error: 0x1770|custom program error: 0x1771/i.test(message)) {
    return new Error("The connected wallet is not authorized for this CredLayer instruction.");
  }
  if (/Blockhash not found|block height exceeded|timeout|timed out/i.test(message)) {
    return new Error(`Transaction confirmation is pending or expired: ${message}`);
  }
  if (/failed to fetch|fetch failed|networkerror|429|503|rpc/i.test(message)) {
    return new Error(`Solana RPC request failed: ${message}`);
  }
  return new Error(message);
}

async function submitAndVerify<T>(
  signer: PublicKey,
  sendTransaction: WalletTransactionSender,
  buildInstruction: () => Promise<TransactionInstruction> | TransactionInstruction,
  verify: () => Promise<T>,
): Promise<WriteResult<T>> {
  const connection = getConnection();
  const instruction = await buildInstruction();
  const latest = await connection.getLatestBlockhash("confirmed");
  const transaction = new Transaction({
    feePayer: signer,
    recentBlockhash: latest.blockhash,
  }).add(instruction);

  let signature: string;
  try {
    signature = await sendTransaction(transaction, connection);
  } catch (error) {
    throw getWriteError(error);
  }

  try {
    const confirmation = await connection.confirmTransaction(
      { signature, ...latest },
      "confirmed",
    );
    if (confirmation.value.err) {
      throw new Error(`On-chain transaction failed: ${JSON.stringify(confirmation.value.err)}`);
    }
  } catch (error) {
    throw new Error(
      `Transaction ${signature} was submitted but confirmation was not verified: ${getWriteError(error).message}`,
    );
  }

  try {
    return { signature, record: await verify() };
  } catch (error) {
    throw new Error(
      `Transaction ${signature} was confirmed, but the account read-back verification failed: ${getWriteError(error).message}`,
    );
  }
}

export async function initializePlatform(
  admin: PublicKey,
  authority: PublicKey,
  sendTransaction: WalletTransactionSender,
): Promise<WriteResult<PlatformConfigurationRecord>> {
  const programId = requireProgramId();
  const status = requireAvailableProgram(await getProgramStatus());
  if (status.platformConfiguration) {
    throw new Error("Platform is already initialized. Initialization cannot be repeated.");
  }
  requireAuthorizedSigner(
    admin,
    status.upgradeAuthority ?? "",
    "program upgrade authority",
  );
  if (authority.equals(PublicKey.default)) {
    throw new Error("Choose a non-zero wallet address for the reporting authority.");
  }

  const platformConfig = derivePlatformConfigAddress(programId);
  const programData = deriveProgramDataAddress(programId);
  return submitAndVerify(
    admin,
    sendTransaction,
    () => initializePlatformInstruction(
      programId,
      admin,
      platformConfig,
      programData,
      authority,
    ),
    async () => {
      const result = await fetchAccountInfo(platformConfig);
      if (result.status !== "found") {
        throw new Error("PlatformConfig PDA does not exist after confirmed initialization.");
      }
      if (!result.account.owner.equals(programId)) {
        throw new Error("PlatformConfig PDA is not owned by the configured CredLayer program.");
      }
      const record = decodePlatformConfiguration(platformConfig, result.account.data, programId);
      if (
        !record.initialized ||
        record.admin !== admin.toBase58() ||
        record.authority !== authority.toBase58()
      ) {
        throw new Error("PlatformConfig read-back does not match the confirmed initialization.");
      }
      return record;
    },
  );
}

export async function registerMarket(
  operator: PublicKey,
  values: {
    marketIdentifier: string;
    marketName: string;
    maximumRiskScore: number | null;
  },
  sendTransaction: WalletTransactionSender,
): Promise<WriteResult<MarketRecord>> {
  const { programId } = await requireInitializedPlatform();
  const marketId = await hashLabel(values.marketIdentifier);
  const marketNameHash = await hashLabel(values.marketName);
  if (
    values.maximumRiskScore !== null &&
    (!Number.isInteger(values.maximumRiskScore) ||
      values.maximumRiskScore < 0 ||
      values.maximumRiskScore > 100)
  ) {
    throw new Error("Maximum risk score must be an integer from 0 to 100.");
  }
  const address = deriveMarketAddress(programId, marketId);
  const existing = await fetchAccountInfo(address);
  if (existing.status === "error") {
    throw new Error(existing.message);
  }
  if (existing.status === "found") {
    throw new Error(`Market is already registered at ${address.toBase58()}.`);
  }

  const result = await submitAndVerify(
    operator,
    sendTransaction,
    () => registerMarketInstruction(
      programId,
      operator,
      derivePlatformConfigAddress(programId),
      address,
      marketId,
      marketNameHash,
      values.maximumRiskScore,
    ),
    async () => {
      const record = await fetchDecodedAccount(address, decodeMarketAccount);
      if (!record || record.marketId !== Buffer.from(marketId).toString("hex")) {
        throw new Error("Registered market account does not match the requested market ID.");
      }
      return record;
    },
  );
  return { ...result, address: address.toBase58() };
}

function classifyRisk(score: number): number {
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    throw new Error("Risk score must be an integer from 0 to 100.");
  }
  return score <= 29 ? 0 : score <= 59 ? 1 : 2;
}

export async function submitWalletAssessment(
  authority: PublicKey,
  values: {
    walletAddress: string;
    riskScore: number;
    evidenceHash: string;
    expiresAt: number;
  },
  sendTransaction: WalletTransactionSender,
): Promise<WriteResult<WalletRiskAssessment>> {
  const { programId, configuration } = await requireInitializedPlatform();
  requireAuthorizedSigner(authority, configuration.authority, "reporting authority");
  const wallet = new PublicKey(values.walletAddress);
  const classification = classifyRisk(values.riskScore);
  const evidenceHash = decodeHex32(values.evidenceHash, "Evidence hash");
  const now = Math.floor(Date.now() / 1000);
  if (
    !Number.isSafeInteger(values.expiresAt) ||
    values.expiresAt <= now ||
    values.expiresAt - now > configuration.maxAttestationTtlSeconds
  ) {
    throw new Error("Expiry must be in the future and within the configured maximum attestation lifetime.");
  }

  const address = deriveWalletAttestationAddress(programId, wallet);
  const existing = await fetchAccountInfo(address);
  if (existing.status === "error") {
    throw new Error(existing.message);
  }
  const instruction = existing.status === "found"
    ? updateWalletAttestationInstruction(
      programId,
      authority,
      derivePlatformConfigAddress(programId),
      address,
      values.riskScore,
      classification,
      evidenceHash,
      BigInt(values.expiresAt),
    )
    : submitWalletAttestationInstruction(
      programId,
      authority,
      derivePlatformConfigAddress(programId),
      address,
      wallet,
      values.riskScore,
      classification,
      evidenceHash,
      BigInt(values.expiresAt),
    );
  if (
    existing.status === "found" &&
    !existing.account.owner.equals(programId)
  ) {
    throw new Error("Wallet attestation PDA is not owned by the configured CredLayer program.");
  }
  if (existing.status === "found") {
    const current = decodeWalletAttestation(address, existing.account.data);
    if (current.revoked) {
      throw new Error("This wallet attestation was revoked and cannot be updated.");
    }
  }

  const result = await submitAndVerify(
    authority,
    sendTransaction,
    () => instruction,
    async () => {
      const record = await fetchDecodedAccount(address, decodeWalletAttestation);
      if (
        !record ||
        record.walletAddress !== wallet.toBase58() ||
        record.riskScore !== values.riskScore ||
        record.classification !== ["Low", "Medium", "High"][classification] ||
        record.evidenceHash !== Buffer.from(evidenceHash).toString("hex") ||
        record.expiresAt !== values.expiresAt
      ) {
        throw new Error("Wallet attestation read-back does not match the submitted assessment.");
      }
      return record;
    },
  );
  return { ...result, address: address.toBase58() };
}

export async function addReporter(
  admin: PublicKey,
  reporter: PublicKey,
  sendTransaction: WalletTransactionSender,
): Promise<WriteResult<ReporterRecord>> {
  const { programId, configuration } = await requireInitializedPlatform();
  requireAuthorizedSigner(admin, configuration.admin, "platform administrator");
  const address = deriveReporterAddress(programId, reporter);
  const existing = await fetchAccountInfo(address);
  if (existing.status === "error") {
    throw new Error(existing.message);
  }
  let instruction: TransactionInstruction;
  if (existing.status === "found") {
    if (!existing.account.owner.equals(programId)) {
      throw new Error("Reporter PDA is not owned by the configured CredLayer program.");
    }
    const current = decodeReporterAccount(address, existing.account.data);
    if (current.active) {
      throw new Error(`Reporter is already active at ${address.toBase58()}.`);
    }
    instruction = setReporterActiveInstruction(
      programId,
      admin,
      derivePlatformConfigAddress(programId),
      address,
      true,
    );
  } else {
    instruction = addReporterInstruction(
      programId,
      admin,
      derivePlatformConfigAddress(programId),
      reporter,
      address,
    );
  }
  const result = await submitAndVerify(admin, sendTransaction, () => instruction, async () => {
    const record = await fetchDecodedAccount(address, decodeReporterAccount);
    if (!record || record.walletAddress !== reporter.toBase58() || !record.active) {
      throw new Error("Reporter account read-back failed validation.");
    }
    return record;
  });
  return { ...result, address: address.toBase58() };
}

export async function submitMarketAlert(
  reporter: PublicKey,
  values: {
    marketId: string;
    alertId: string;
    severity: number;
    alertType: number;
    evidenceHash: string;
  },
  sendTransaction: WalletTransactionSender,
): Promise<WriteResult<MarketAlertRecord>> {
  const { programId } = await requireInitializedPlatform();
  const marketId = decodeHex32(values.marketId, "Market ID");
  let alertId: bigint;
  try {
    alertId = BigInt(values.alertId);
  } catch {
    throw new Error("Alert ID must be an unsigned integer.");
  }
  if (!Number.isInteger(values.severity) || values.severity < 0 || values.severity > 4) {
    throw new Error("Alert severity must be an integer from 0 to 4.");
  }
  if (!Number.isInteger(values.alertType) || values.alertType < 0 || values.alertType > 4) {
    throw new Error("Alert type must be an integer from 0 to 4.");
  }
  const evidenceHash = decodeHex32(values.evidenceHash, "Evidence hash");
  const marketAddress = deriveMarketAddress(programId, marketId);
  const market = await fetchDecodedAccount(marketAddress, decodeMarketAccount);
  if (!market) {
    throw new Error("Market account does not exist. Register the market before submitting an alert.");
  }
  if (!market.isActive) {
    throw new Error("The selected market is inactive.");
  }

  const reporterAccount = await fetchDecodedAccount(
    deriveReporterAddress(programId, reporter),
    decodeReporterAccount,
  );
  if (!reporterAccount) {
    throw new Error("Reporter is not registered. Ask the platform administrator to add this wallet as a reporter.");
  }
  if (!reporterAccount.active) {
    throw new Error("Reporter account is inactive.");
  }

  const alertAddress = deriveMarketAlertAddress(programId, marketId, alertId);
  const existing = await fetchAccountInfo(alertAddress);
  if (existing.status === "error") {
    throw new Error(existing.message);
  }
  if (existing.status === "found") {
    throw new Error(`Alert ID is already recorded at ${alertAddress.toBase58()}.`);
  }

  const result = await submitAndVerify(
    reporter,
    sendTransaction,
    () => submitMarketAlertInstruction(
      programId,
      reporter,
      derivePlatformConfigAddress(programId),
      deriveReporterAddress(programId, reporter),
      marketAddress,
      alertAddress,
      alertId,
      values.severity,
      values.alertType,
      evidenceHash,
    ),
    async () => {
      const record = await fetchDecodedAccount(alertAddress, decodeMarketAlert);
      if (
        !record ||
        record.marketAddress !== marketAddress.toBase58() ||
        record.reporter !== reporter.toBase58() ||
        record.alertId !== alertId.toString() ||
        record.evidenceHash !== Buffer.from(evidenceHash).toString("hex")
      ) {
        throw new Error("Market alert read-back does not match the submitted alert.");
      }
      return record;
    },
  );
  return { ...result, address: alertAddress.toBase58() };
}

export async function updateMarketAlertStatus(
  signer: PublicKey,
  values: { marketId: string; alertId: string; newStatus: number },
  sendTransaction: WalletTransactionSender,
): Promise<WriteResult<MarketAlertRecord>> {
  const { programId, configuration } = await requireInitializedPlatform();
  const marketId = decodeHex32(values.marketId, "Market ID");
  const marketAddress = deriveMarketAddress(programId, marketId);
  const market = await fetchDecodedAccount(marketAddress, decodeMarketAccount);
  if (!market) {
    throw new Error("Market account does not exist.");
  }
  if (signer.toBase58() !== market.operator && signer.toBase58() !== configuration.admin) {
    throw new Error("Only the market operator or platform administrator can update this alert.");
  }
  const alertId = BigInt(values.alertId);
  const alertAddress = deriveMarketAlertAddress(programId, marketId, alertId);
  const current = await fetchDecodedAccount(alertAddress, decodeMarketAlert);
  if (!current) {
    throw new Error("Market alert account does not exist.");
  }
  if (
    !(
      (current.status === 0 && (values.newStatus === 1 || values.newStatus === 2)) ||
      (current.status === 1 && values.newStatus === 2)
    )
  ) {
    throw new Error("Requested alert status transition is not allowed by the CredLayer program.");
  }

  const result = await submitAndVerify(
    signer,
    sendTransaction,
    () => updateAlertStatusInstruction(
      programId,
      signer,
      derivePlatformConfigAddress(programId),
      marketAddress,
      alertAddress,
      values.newStatus,
    ),
    async () => {
      const updated = await fetchDecodedAccount(alertAddress, decodeMarketAlert);
      if (!updated || updated.status !== values.newStatus) {
        throw new Error("Alert status read-back does not match the submitted status.");
      }
      return updated;
    },
  );
  return { ...result, address: alertAddress.toBase58() };
}
