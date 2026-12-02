import {
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  type AccountMeta,
} from "@solana/web3.js";

const DISCRIMINATORS = {
  initializePlatform: [119, 201, 101, 45, 75, 122, 89, 3],
  registerMarket: [24, 163, 183, 185, 145, 243, 36, 146],
  submitWalletAttestation: [41, 186, 191, 166, 8, 80, 91, 129],
  updateWalletAttestation: [54, 176, 64, 168, 200, 26, 150, 124],
  submitMarketAlert: [20, 93, 139, 52, 160, 24, 129, 69],
  updateAlertStatus: [121, 8, 185, 91, 8, 20, 156, 254],
  addReporter: [158, 153, 12, 6, 217, 41, 252, 157],
  setReporterActive: [129, 254, 45, 39, 123, 190, 124, 187],
} as const;

function bytes(...values: Uint8Array[]): Buffer {
  return Buffer.concat(values.map((value) => Buffer.from(value)));
}

function u8(value: number): Buffer {
  if (!Number.isInteger(value) || value < 0 || value > 255) {
    throw new Error("Expected an unsigned 8-bit integer.");
  }
  return Buffer.from([value]);
}

function u64(value: bigint): Buffer {
  if (value < BigInt(0) || value > BigInt("18446744073709551615")) {
    throw new Error("Expected an unsigned 64-bit integer.");
  }
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(value);
  return buffer;
}

function optionU8(value: number | null): Buffer {
  return value === null ? Buffer.from([0]) : bytes(Buffer.from([1]), u8(value));
}

function instruction(
  programId: PublicKey,
  keys: AccountMeta[],
  discriminator: readonly number[],
  ...args: Uint8Array[]
): TransactionInstruction {
  return new TransactionInstruction({
    programId,
    keys,
    data: bytes(Buffer.from(discriminator), ...args),
  });
}

export function initializePlatformInstruction(
  programId: PublicKey,
  admin: PublicKey,
  platformConfig: PublicKey,
  programData: PublicKey,
  authority: PublicKey,
): TransactionInstruction {
  return instruction(
    programId,
    [
      { pubkey: admin, isSigner: true, isWritable: true },
      { pubkey: platformConfig, isSigner: false, isWritable: true },
      { pubkey: programId, isSigner: false, isWritable: false },
      { pubkey: programData, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    DISCRIMINATORS.initializePlatform,
    authority.toBuffer(),
  );
}

export function registerMarketInstruction(
  programId: PublicKey,
  operator: PublicKey,
  platformConfig: PublicKey,
  market: PublicKey,
  marketId: Uint8Array,
  marketNameHash: Uint8Array,
  maximumRiskScore: number | null,
): TransactionInstruction {
  if (marketId.length !== 32 || marketNameHash.length !== 32) {
    throw new Error("Market identifiers and name hashes must be exactly 32 bytes.");
  }
  if (maximumRiskScore !== null && maximumRiskScore > 100) {
    throw new Error("Maximum risk score must be between 0 and 100.");
  }
  return instruction(
    programId,
    [
      { pubkey: operator, isSigner: true, isWritable: true },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: market, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    DISCRIMINATORS.registerMarket,
    Buffer.from(marketId),
    Buffer.from(marketNameHash),
    optionU8(maximumRiskScore),
  );
}

export function submitWalletAttestationInstruction(
  programId: PublicKey,
  authority: PublicKey,
  platformConfig: PublicKey,
  attestation: PublicKey,
  wallet: PublicKey,
  riskScore: number,
  riskClassification: number,
  evidenceHash: Uint8Array,
  expiresAt: bigint,
): TransactionInstruction {
  if (evidenceHash.length !== 32) {
    throw new Error("Evidence hash must be exactly 32 bytes.");
  }
  return instruction(
    programId,
    [
      { pubkey: authority, isSigner: true, isWritable: true },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: attestation, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    DISCRIMINATORS.submitWalletAttestation,
    wallet.toBuffer(),
    u8(riskScore),
    u8(riskClassification),
    Buffer.from(evidenceHash),
    u64(expiresAt),
  );
}

export function updateWalletAttestationInstruction(
  programId: PublicKey,
  authority: PublicKey,
  platformConfig: PublicKey,
  attestation: PublicKey,
  riskScore: number,
  riskClassification: number,
  evidenceHash: Uint8Array,
  expiresAt: bigint,
): TransactionInstruction {
  if (evidenceHash.length !== 32) {
    throw new Error("Evidence hash must be exactly 32 bytes.");
  }
  return instruction(
    programId,
    [
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: attestation, isSigner: false, isWritable: true },
    ],
    DISCRIMINATORS.updateWalletAttestation,
    u8(riskScore),
    u8(riskClassification),
    Buffer.from(evidenceHash),
    u64(expiresAt),
  );
}

export function submitMarketAlertInstruction(
  programId: PublicKey,
  reporter: PublicKey,
  platformConfig: PublicKey,
  reporterAccount: PublicKey,
  market: PublicKey,
  alert: PublicKey,
  alertId: bigint,
  severity: number,
  alertType: number,
  evidenceHash: Uint8Array,
): TransactionInstruction {
  if (severity > 4 || alertType > 4 || evidenceHash.length !== 32) {
    throw new Error("Alert severity, type, or evidence hash is invalid.");
  }
  return instruction(
    programId,
    [
      { pubkey: reporter, isSigner: true, isWritable: true },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: reporterAccount, isSigner: false, isWritable: false },
      { pubkey: market, isSigner: false, isWritable: false },
      { pubkey: alert, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    DISCRIMINATORS.submitMarketAlert,
    u64(alertId),
    u8(severity),
    u8(alertType),
    Buffer.from(evidenceHash),
  );
}

export function updateAlertStatusInstruction(
  programId: PublicKey,
  signer: PublicKey,
  platformConfig: PublicKey,
  market: PublicKey,
  alert: PublicKey,
  newStatus: number,
): TransactionInstruction {
  if (newStatus !== 1 && newStatus !== 2) {
    throw new Error("Alert status must be Under Review (1) or Resolved (2).");
  }
  return instruction(
    programId,
    [
      { pubkey: signer, isSigner: true, isWritable: false },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: market, isSigner: false, isWritable: false },
      { pubkey: alert, isSigner: false, isWritable: true },
    ],
    DISCRIMINATORS.updateAlertStatus,
    u8(newStatus),
  );
}

export function addReporterInstruction(
  programId: PublicKey,
  admin: PublicKey,
  platformConfig: PublicKey,
  reporter: PublicKey,
  reporterAccount: PublicKey,
): TransactionInstruction {
  return instruction(
    programId,
    [
      { pubkey: admin, isSigner: true, isWritable: true },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: reporter, isSigner: false, isWritable: false },
      { pubkey: reporterAccount, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    DISCRIMINATORS.addReporter,
  );
}

export function setReporterActiveInstruction(
  programId: PublicKey,
  admin: PublicKey,
  platformConfig: PublicKey,
  reporterAccount: PublicKey,
  active: boolean,
): TransactionInstruction {
  return instruction(
    programId,
    [
      { pubkey: admin, isSigner: true, isWritable: false },
      { pubkey: platformConfig, isSigner: false, isWritable: false },
      { pubkey: reporterAccount, isSigner: false, isWritable: true },
    ],
    DISCRIMINATORS.setReporterActive,
    Buffer.from([active ? 1 : 0]),
  );
}

export const instructionDiscriminators = DISCRIMINATORS;
