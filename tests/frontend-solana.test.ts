import { assert } from "chai";
import { PublicKey } from "@solana/web3.js";
import {
  decodeMarketAccount,
  decodePlatformConfiguration,
  decodeWalletAttestation,
} from "../frontend/lib/solana/accounts";
import { decodeHex32, formatHex, hashLabel } from "../frontend/lib/solana/encoding";
import {
  addReporterInstruction,
  initializePlatformInstruction,
  registerMarketInstruction,
  submitMarketAlertInstruction,
  submitWalletAttestationInstruction,
  updateAlertStatusInstruction,
  updateWalletAttestationInstruction,
  setReporterActiveInstruction,
} from "../frontend/lib/solana/instructions";
import {
  deriveMarketAddress,
  deriveMarketAlertAddress,
  derivePlatformConfigAddress,
  deriveReporterAddress,
  deriveWalletAttestationAddress,
} from "../frontend/lib/solana/program";

const programId = new PublicKey("HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y");
const wallet = new PublicKey("Ge2UZkH7nEixWuM8YU7WSa4SjHYuKyEjrk5yRYfwVCAb");
const admin = new PublicKey("11111111111111111111111111111111");

describe("CredLayer frontend Solana integration", () => {
  it("derives account PDAs from the Rust program seeds", async () => {
    const marketId = await hashLabel("market-A");
    assert.equal(
      derivePlatformConfigAddress(programId).toBase58(),
      "3x51n4DGsMuANAb7FqDreSRJgoDsbNeVLdcWPuXtgEPU",
    );
    assert.equal(
      deriveWalletAttestationAddress(programId, wallet).toBase58(),
      "FmcTz4Z2dpZDaWM8msReX9V1bwnAjpgD78TXBH3U3R1j",
    );
    assert.equal(
      deriveReporterAddress(programId, wallet).toBase58(),
      "Gb4LGFyHZEXvbv8qbrxVZrsuGER34CaHV9ZqYWsoTNgb",
    );
    assert.equal(
      deriveMarketAddress(programId, marketId).toBase58(),
      "Cbjd4YZfGAX554Mh5wFHFDV2qEDYAo2GmpTQ8bt76a8H",
    );
    assert.equal(
      deriveMarketAlertAddress(programId, marketId, BigInt(1)).toBase58(),
      "5zMfNyPhR5TJ1sRaYagfu5PF5TP2z4stKY9xEPsf6Znj",
    );
  });

  it("encodes Anchor instruction discriminators, arguments, and account roles", () => {
    const platform = derivePlatformConfigAddress(programId);
    const programData = new PublicKey("SysvarRent111111111111111111111111111111111");
    const initialize = initializePlatformInstruction(programId, admin, platform, programData, wallet);
    assert.deepEqual(initialize.data.subarray(0, 8), Buffer.from([119, 201, 101, 45, 75, 122, 89, 3]));
    assert.equal(initialize.keys[0].isSigner, true);
    assert.equal(initialize.keys[0].isWritable, true);

    const id = new Uint8Array(32).fill(1);
    const nameHash = new Uint8Array(32).fill(2);
    const market = deriveMarketAddress(programId, id);
    const register = registerMarketInstruction(programId, admin, platform, market, id, nameHash, 30);
    assert.deepEqual(register.data.subarray(0, 8), Buffer.from([24, 163, 183, 185, 145, 243, 36, 146]));
    assert.equal(register.data.length, 74);
    assert.equal(register.keys[0].isSigner, true);
    assert.equal(register.keys[2].isWritable, true);

    const evidence = new Uint8Array(32).fill(3);
    const attestation = submitWalletAttestationInstruction(
      programId, admin, platform, wallet, wallet, 35, 1, evidence, BigInt(1_900_000_000),
    );
    assert.deepEqual(attestation.data.subarray(0, 8), Buffer.from([41, 186, 191, 166, 8, 80, 91, 129]));
    assert.equal(attestation.data.length, 82);
    const updateAttestation = updateWalletAttestationInstruction(
      programId, admin, platform, wallet, 35, 1, evidence, BigInt(1_900_000_000),
    );
    assert.deepEqual(updateAttestation.data.subarray(0, 8), Buffer.from([54, 176, 64, 168, 200, 26, 150, 124]));
    assert.equal(updateAttestation.data.length, 50);

    const alert = submitMarketAlertInstruction(
      programId, admin, platform, admin, market,
      deriveMarketAlertAddress(programId, id, BigInt(7)),
      BigInt(7), 3, 1, evidence,
    );
    assert.deepEqual(alert.data.subarray(0, 8), Buffer.from([20, 93, 139, 52, 160, 24, 129, 69]));
    assert.equal(alert.data.readBigUInt64LE(8), BigInt(7));
    assert.equal(alert.keys[3].pubkey.toBase58(), market.toBase58());

    const updateStatus = updateAlertStatusInstruction(programId, admin, platform, market, admin, 2);
    assert.deepEqual(updateStatus.data.subarray(0, 8), Buffer.from([121, 8, 185, 91, 8, 20, 156, 254]));
    assert.equal(updateStatus.data[8], 2);

    const reporterAddress = deriveReporterAddress(programId, admin);
    const addReporter = addReporterInstruction(programId, admin, platform, admin, reporterAddress);
    assert.deepEqual(addReporter.data, Buffer.from([158, 153, 12, 6, 217, 41, 252, 157]));
    assert.equal(addReporter.keys[0].isSigner, true);
    assert.equal(addReporter.keys[3].isWritable, true);
    const reactivateReporter = setReporterActiveInstruction(programId, admin, platform, reporterAddress, true);
    assert.deepEqual(reactivateReporter.data, Buffer.from([129, 254, 45, 39, 123, 190, 124, 187, 1]));
  });

  it("decodes accounts using the IDL field order and rejects layout mismatches", () => {
    const ttl = Buffer.alloc(8);
    ttl.writeBigInt64LE(BigInt(2_592_000));
    const platformData = Buffer.concat([
      Buffer.from([160, 78, 128, 0, 248, 83, 230, 160]),
      admin.toBuffer(),
      wallet.toBuffer(),
      Buffer.from([1, 0]),
      ttl,
      Buffer.from([9]),
    ]);
    const config = decodePlatformConfiguration(
      derivePlatformConfigAddress(programId),
      platformData,
      programId,
    );
    assert.isTrue(config.initialized);
    assert.isFalse(config.paused);
    assert.equal(config.admin, admin.toBase58());
    assert.equal(config.authority, wallet.toBase58());
    assert.equal(config.maxAttestationTtlSeconds, 2_592_000);

    const marketData = Buffer.concat([
      Buffer.from([201, 78, 187, 225, 240, 198, 201, 251]),
      Buffer.alloc(32, 1),
      wallet.toBuffer(),
      Buffer.alloc(32, 2),
      Buffer.from([30, 1]),
      Buffer.alloc(8),
      Buffer.from([4]),
    ]);
    const market = decodeMarketAccount(new PublicKey(admin), marketData);
    assert.equal(market.marketId, "01".repeat(32));
    assert.equal(market.operator, wallet.toBase58());
    assert.equal(market.maximumRiskScore, 30);
    assert.isTrue(market.isActive);

    const assessmentData = Buffer.concat([
      Buffer.from([235, 37, 105, 36, 113, 163, 14, 130]),
      wallet.toBuffer(),
      Buffer.from([35, 1]),
      Buffer.alloc(32, 3),
      admin.toBuffer(),
      Buffer.alloc(8),
      Buffer.alloc(8),
      Buffer.from([0, 1, 0, 7]),
    ]);
    const assessment = decodeWalletAttestation(new PublicKey(admin), assessmentData);
    assert.equal(assessment.walletAddress, wallet.toBase58());
    assert.equal(assessment.riskScore, 35);
    assert.equal(assessment.classification, "Medium");
    assert.isFalse(assessment.revoked);
    assert.equal(assessment.evidenceHash, "03".repeat(32));
    assert.throws(() => decodeMarketAccount(new PublicKey(admin), Buffer.alloc(10)), /unexpected data size/);
  });

  it("validates 32-byte evidence and market hashes", async () => {
    const hash = await hashLabel("CredLayer");
    assert.equal(hash.length, 32);
    assert.equal(formatHex(hash), "7511fe3618eb8dab528e78f50205519fb72277f2a257398bcc5a204d22258add");
    assert.equal(decodeHex32(formatHex(hash), "Evidence hash").length, 32);
    assert.throws(() => decodeHex32("abc", "Evidence hash"), /64 hexadecimal/);
    assert.throws(() => decodeHex32("00".repeat(32), "Evidence hash"), /all zeroes/);
  });
});
