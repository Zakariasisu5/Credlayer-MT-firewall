import { PublicKey } from "@solana/web3.js";

export type ProgramConfiguration =
  | { status: "configured"; programId: PublicKey; idlAvailable: false }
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
      idlAvailable: false,
    };
  } catch {
    return {
      status: "error",
      message: "NEXT_PUBLIC_CREDLAYER_PROGRAM_ID is not a valid Solana address.",
    };
  }
}
