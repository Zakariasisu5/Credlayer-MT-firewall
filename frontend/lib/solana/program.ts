import { PublicKey } from "@solana/web3.js";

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
