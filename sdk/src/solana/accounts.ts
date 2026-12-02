import { PublicKey, type GetProgramAccountsFilter } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { BPF_LOADER_UPGRADEABLE, PROGRAM_ID, SEEDS } from "./constants";
import type { CredLayerProgram } from "./program";
import type { Bytes32, Keyed, MarketAccountData, MarketIntegrityAlertData, PlatformConfigAccount, ReporterAccountData, WalletRiskAttestationData } from "./types";

const enc = new TextEncoder();
const find = (seeds: Uint8Array[], programId: PublicKey = PROGRAM_ID) => PublicKey.findProgramAddressSync(seeds, programId)[0];

export const platformPda = (id = PROGRAM_ID) => find([enc.encode(SEEDS.platform)], id);
export const marketPda = (marketId: Bytes32, id = PROGRAM_ID) => find([enc.encode(SEEDS.market), Uint8Array.from(marketId)], id);
export const walletRiskPda = (wallet: PublicKey, id = PROGRAM_ID) => find([enc.encode(SEEDS.walletRisk), wallet.toBytes()], id);
export const reporterPda = (wallet: PublicKey, id = PROGRAM_ID) => find([enc.encode(SEEDS.reporter), wallet.toBytes()], id);
export const alertPda = (marketId: Bytes32, alertId: number | bigint | BN, id = PROGRAM_ID) =>
  find([enc.encode(SEEDS.alert), Uint8Array.from(marketId), Uint8Array.from(new BN(alertId.toString()).toArray("le", 8))], id);
export const programDataPda = (id = PROGRAM_ID) => PublicKey.findProgramAddressSync([id.toBytes()], BPF_LOADER_UPGRADEABLE)[0];

interface Reader<T> {
  fetchNullable(address: PublicKey): Promise<T | null>;
  all(filters?: GetProgramAccountsFilter[]): Promise<Keyed<T>[]>;
}
const reader = <T,>(p: CredLayerProgram, name: string): Reader<T> => (p.account as unknown as Record<string, Reader<T>>)[name];

export const fetchPlatformConfig = (p: CredLayerProgram): Promise<PlatformConfigAccount | null> =>
  reader<PlatformConfigAccount>(p, "platformConfig").fetchNullable(platformPda(p.programId));

export const fetchMarkets = (p: CredLayerProgram): Promise<Keyed<MarketAccountData>[]> => reader<MarketAccountData>(p, "marketAccount").all();

export const fetchMarket = (p: CredLayerProgram, marketId: Bytes32) => reader<MarketAccountData>(p, "marketAccount").fetchNullable(marketPda(marketId, p.programId));

export const fetchWalletAttestation = (p: CredLayerProgram, wallet: PublicKey): Promise<WalletRiskAttestationData | null> =>
  reader<WalletRiskAttestationData>(p, "walletRiskAttestation").fetchNullable(walletRiskPda(wallet, p.programId));

/** All alerts, optionally limited to one market account address. */
export async function fetchAlerts(p: CredLayerProgram, market?: PublicKey): Promise<Keyed<MarketIntegrityAlertData>[]> {
  const all = await reader<MarketIntegrityAlertData>(p, "marketIntegrityAlert").all();
  return market ? all.filter((a) => a.account.market.equals(market)) : all;
}

export const fetchReporter = (p: CredLayerProgram, wallet: PublicKey): Promise<ReporterAccountData | null> =>
  reader<ReporterAccountData>(p, "reporterAccount").fetchNullable(reporterPda(wallet, p.programId));

/** True if the attestation exists, is not revoked, and has not expired at `nowSecs`. Mirrors the on-chain check. */
export function isAttestationValid(a: WalletRiskAttestationData, nowSecs = Math.floor(Date.now() / 1000)): boolean {
  return !a.revoked && nowSecs < a.expiresAt.toNumber();
}
