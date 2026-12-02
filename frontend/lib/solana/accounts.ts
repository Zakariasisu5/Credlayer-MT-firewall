import { PublicKey, type AccountInfo } from "@solana/web3.js";
import { getConnection } from "./connection";
import { getSolanaErrorMessage } from "./errors";
import {
  derivePlatformConfigAddress,
  requireProgramId,
} from "./program";
import type {
  MarketAlertRecord,
  MarketRecord,
  PlatformConfigurationRecord,
  ReporterRecord,
  WalletRiskAssessment,
} from "./types";

export type AccountReadResult =
  | { status: "found"; address: string; account: AccountInfo<Buffer> }
  | { status: "not-found"; address: string }
  | { status: "error"; message: string };

export interface AccountLayout {
  discriminator: string;
  dataSize: number;
}

const ACCOUNT_LAYOUTS = {
  PlatformConfig: { discriminator: "TpBAT62Rqks", dataSize: 83 },
  MarketAccount: { discriminator: "afwFqcydEve", dataSize: 115 },
  WalletRiskAttestation: { discriminator: "gLDJQeuDhZb", dataSize: 126 },
  MarketIntegrityAlert: { discriminator: "JcyuegLJha", dataSize: 204 },
  ReporterAccount: { discriminator: "M6Di2Nk42F9", dataSize: 82 },
} satisfies Record<string, AccountLayout>;

export async function fetchAccountInfo(address: PublicKey): Promise<AccountReadResult> {
  try {
    const account = await getConnection().getAccountInfo(address);
    return account
      ? { status: "found", address: address.toBase58(), account }
      : { status: "not-found", address: address.toBase58() };
  } catch (error) {
    return { status: "error", message: getSolanaErrorMessage(error) };
  }
}

export async function fetchProgramAccounts(layout: AccountLayout) {
  return getConnection().getProgramAccounts(requireProgramId(), {
    filters: [
      { dataSize: layout.dataSize },
      { memcmp: { offset: 0, bytes: layout.discriminator } },
    ],
  });
}

class AccountReader {
  private offset = 8;
  private readonly view: DataView;

  constructor(
    private readonly data: Buffer,
    layout: AccountLayout,
  ) {
    if (data.length !== layout.dataSize) {
      throw new Error("On-chain account has an unexpected data size.");
    }

    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }

  readU8(): number {
    const value = this.view.getUint8(this.offset);
    this.offset += 1;
    return value;
  }

  readU16(): number {
    const value = this.view.getUint16(this.offset, true);
    this.offset += 2;
    return value;
  }

  readI64(): number {
    const value = Number(this.view.getBigInt64(this.offset, true));
    if (!Number.isSafeInteger(value)) {
      throw new Error("On-chain timestamp is outside the safe integer range.");
    }
    this.offset += 8;
    return value;
  }

  readU64String(): string {
    const value = this.view.getBigUint64(this.offset, true).toString();
    this.offset += 8;
    return value;
  }

  readBool(): boolean {
    const value = this.readU8();
    if (value !== 0 && value !== 1) {
      throw new Error("On-chain account contains an invalid boolean.");
    }
    return value === 1;
  }

  readPublicKey(): PublicKey {
    const value = this.readBytes(32);
    return new PublicKey(value);
  }

  readHex(length: number): string {
    return Array.from(this.readBytes(length), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  }

  finish(): void {
    if (this.offset !== this.data.length) {
      throw new Error("On-chain account layout does not match the CredLayer IDL.");
    }
  }

  private readBytes(length: number): Uint8Array {
    const value = this.data.subarray(this.offset, this.offset + length);
    if (value.length !== length) {
      throw new Error("On-chain account data is truncated.");
    }
    this.offset += length;
    return value;
  }
}

function createReader(data: Buffer, layout: AccountLayout): AccountReader {
  const reader = new AccountReader(data, layout);
  const expectedDiscriminator = DISCRIMINATOR_BYTES[layout.discriminator];
  if (!expectedDiscriminator) {
    throw new Error("Unsupported CredLayer account type.");
  }

  const actualDiscriminator = data.subarray(0, 8);
  if (!expectedDiscriminator.every((byte, index) => byte === actualDiscriminator[index])) {
    throw new Error("On-chain account discriminator does not match the CredLayer IDL.");
  }
  return reader;
}

const DISCRIMINATOR_BYTES: Record<string, number[]> = {
  [ACCOUNT_LAYOUTS.PlatformConfig.discriminator]: [160, 78, 128, 0, 248, 83, 230, 160],
  [ACCOUNT_LAYOUTS.MarketAccount.discriminator]: [201, 78, 187, 225, 240, 198, 201, 251],
  [ACCOUNT_LAYOUTS.WalletRiskAttestation.discriminator]: [235, 37, 105, 36, 113, 163, 14, 130],
  [ACCOUNT_LAYOUTS.MarketIntegrityAlert.discriminator]: [1, 208, 248, 230, 115, 7, 197, 29],
  [ACCOUNT_LAYOUTS.ReporterAccount.discriminator]: [120, 28, 52, 2, 75, 77, 169, 96],
};

function classificationLabel(value: number): string {
  return ["Low", "Medium", "High"][value] ?? `Unknown (${value})`;
}

export function decodePlatformConfiguration(
  address: PublicKey,
  data: Buffer,
  programId: PublicKey,
): PlatformConfigurationRecord {
  const reader = createReader(data, ACCOUNT_LAYOUTS.PlatformConfig);
  const admin = reader.readPublicKey().toBase58();
  const authority = reader.readPublicKey().toBase58();
  const initialized = reader.readBool();
  const paused = reader.readBool();
  const maxAttestationTtlSeconds = reader.readI64();
  reader.readU8();
  reader.finish();

  return {
    programId: programId.toBase58(),
    configAddress: address.toBase58(),
    initialized,
    paused,
    admin,
    authority,
    maxAttestationTtlSeconds,
  };
}

export function decodeMarketAccount(
  address: PublicKey,
  data: Buffer,
): MarketRecord {
  const reader = createReader(data, ACCOUNT_LAYOUTS.MarketAccount);
  const marketId = reader.readHex(32);
  const operator = reader.readPublicKey().toBase58();
  const marketNameHash = reader.readHex(32);
  const maximumRiskScore = reader.readU8();
  const isActive = reader.readBool();
  const createdAt = reader.readI64();
  reader.readU8();
  reader.finish();

  return {
    address: address.toBase58(),
    marketId,
    marketNameHash,
    operator,
    maximumRiskScore,
    isActive,
    createdAt,
  };
}

export function decodeWalletAttestation(
  address: PublicKey,
  data: Buffer,
): WalletRiskAssessment {
  const reader = createReader(data, ACCOUNT_LAYOUTS.WalletRiskAttestation);
  const walletAddress = reader.readPublicKey().toBase58();
  const riskScore = reader.readU8();
  const classification = classificationLabel(reader.readU8());
  const evidenceHash = reader.readHex(32);
  const attestor = reader.readPublicKey().toBase58();
  const assessedAt = reader.readI64();
  const expiresAt = reader.readI64();
  const revoked = reader.readBool();
  reader.readU16();
  reader.readU8();
  reader.finish();

  return {
    walletAddress,
    riskScore,
    classification,
    assessedAt,
    expiresAt,
    revoked,
    attestor,
    evidenceHash,
  };
}

export function decodeMarketAlert(
  address: PublicKey,
  data: Buffer,
): MarketAlertRecord {
  const reader = createReader(data, ACCOUNT_LAYOUTS.MarketIntegrityAlert);
  const marketAddress = reader.readPublicKey().toBase58();
  const alertId = reader.readU64String();
  const severity = reader.readU8();
  const alertType = reader.readU8();
  const evidenceHash = reader.readHex(32);
  const reporter = reader.readPublicKey().toBase58();
  const createdAt = reader.readI64();
  const status = reader.readU8();
  reader.readPublicKey();
  reader.readI64();
  reader.readPublicKey();
  reader.readI64();
  reader.readU8();
  reader.finish();

  return {
    address: address.toBase58(),
    marketAddress,
    alertId,
    severity,
    alertType,
    evidenceHash,
    reporter,
    createdAt,
    status,
  };
}

export function decodeReporterAccount(
  address: PublicKey,
  data: Buffer,
): ReporterRecord {
  const reader = createReader(data, ACCOUNT_LAYOUTS.ReporterAccount);
  const walletAddress = reader.readPublicKey().toBase58();
  const addedBy = reader.readPublicKey().toBase58();
  const active = reader.readBool();
  const addedAt = reader.readI64();
  reader.readU8();
  reader.finish();
  return { address: address.toBase58(), walletAddress, addedBy, active, addedAt };
}

export async function fetchDecodedAccount<T>(
  address: PublicKey,
  decode: (address: PublicKey, data: Buffer) => T,
): Promise<T | null> {
  const result = await fetchAccountInfo(address);
  if (result.status === "error") {
    throw new Error(result.message);
  }
  if (result.status === "not-found") {
    return null;
  }
  if (!result.account.owner.equals(requireProgramId())) {
    throw new Error(`Account ${address.toBase58()} is not owned by the configured CredLayer program.`);
  }
  return decode(address, result.account.data);
}

export async function fetchPlatformConfiguration() {
  const programId = requireProgramId();
  const address = derivePlatformConfigAddress(programId);
  const result = await fetchAccountInfo(address);

  if (result.status === "error") {
    throw new Error(result.message);
  }
  if (result.status === "not-found") {
    return null;
  }
  if (!result.account.owner.equals(programId)) {
    throw new Error("Platform configuration account is not owned by the configured CredLayer program.");
  }
  return decodePlatformConfiguration(address, result.account.data, programId);
}

export const accountLayouts = ACCOUNT_LAYOUTS;
