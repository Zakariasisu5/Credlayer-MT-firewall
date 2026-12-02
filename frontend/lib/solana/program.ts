import { PublicKey } from "@solana/web3.js";

export const UPGRADEABLE_LOADER_ID = new PublicKey(
  "BPFLoaderUpgradeab1e11111111111111111111111",
);

export type ProgramConfiguration =
  | { status: "configured"; programId: PublicKey }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

export function getProgramConfiguration(): ProgramConfiguration {
  const address = process.env.NEXT_PUBLIC_CREDLAYER_PROGRAM_ID?.trim();
  if (!address) {
    return {
      status: "unavailable",
      message: "Contract integration pending. Configure the deployed program address and generated IDL.",
    };
  }

  try {
    return {
      status: "configured",
      programId: new PublicKey(address),
    };
  } catch {
    return {
      status: "error",
      message: "NEXT_PUBLIC_CREDLAYER_PROGRAM_ID is not a valid Solana address.",
    };
  }
}

export function requireProgramId(): PublicKey {
  const configuration = getProgramConfiguration();
  if (configuration.status !== "configured") {
    throw new Error(configuration.message);
  }
  return configuration.programId;
}

export function derivePlatformConfigAddress(programId: PublicKey): PublicKey {
  const [address] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("platform_config")],
    programId,
  );
  return address;
}

export function deriveWalletAttestationAddress(
  programId: PublicKey,
  wallet: PublicKey,
): PublicKey {
  const [address] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("wallet_risk"), wallet.toBuffer()],
    programId,
  );
  return address;
}

export function deriveMarketAddress(programId: PublicKey, marketId: Uint8Array): PublicKey {
  if (marketId.length !== 32) {
    throw new Error("Market ID must contain exactly 32 bytes.");
  }
  const [address] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("market"), marketId],
    programId,
  );
  return address;
}

export function deriveReporterAddress(programId: PublicKey, reporter: PublicKey): PublicKey {
  const [address] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("reporter"), reporter.toBuffer()],
    programId,
  );
  return address;
}

export function deriveMarketAlertAddress(
  programId: PublicKey,
  marketId: Uint8Array,
  alertId: bigint,
): PublicKey {
  if (marketId.length !== 32 || alertId < BigInt(0) || alertId > BigInt("18446744073709551615")) {
    throw new Error("Market alert PDA inputs are invalid.");
  }
  const idBytes = new Uint8Array(8);
  new DataView(idBytes.buffer).setBigUint64(0, alertId, true);
  const [address] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("market_alert"), marketId, idBytes],
    programId,
  );
  return address;
}

export function deriveProgramDataAddress(programId: PublicKey): PublicKey {
  const [address] = PublicKey.findProgramAddressSync(
    [programId.toBuffer()],
    UPGRADEABLE_LOADER_ID,
  );
  return address;
}
