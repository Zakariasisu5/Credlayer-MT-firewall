import { PublicKey } from "@solana/web3.js";
import { getConnection } from "../solana/connection";
import { fetchPlatformConfiguration } from "../solana/accounts";
import {
  deriveProgramDataAddress,
  getProgramConfiguration,
  UPGRADEABLE_LOADER_ID,
} from "../solana/program";
import type { PlatformConfigurationRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export interface ProgramStatusRecord {
  programId: string;
  executable: boolean;
  programDataAddress: string;
  upgradeAuthority: string | null;
  platformConfiguration: PlatformConfigurationRecord | null;
}

export async function getProgramStatus(): Promise<ServiceResult<ProgramStatusRecord>> {
  const configuration = getProgramConfiguration();
  if (configuration.status === "unavailable") {
    return configuration;
  }
  if (configuration.status === "error") {
    throw new Error(configuration.message);
  }

  const programAccount = await getConnection().getAccountInfo(configuration.programId);
  if (!programAccount) {
    return {
      status: "unavailable",
      message: `Configured program ${configuration.programId.toBase58()} was not found on the selected network. Check the RPC/network setting and program ID.`,
    };
  }
  if (!programAccount.executable) {
    throw new Error("The configured Solana address exists but is not an executable program.");
  }
  if (!programAccount.owner.equals(UPGRADEABLE_LOADER_ID)) {
    throw new Error("The configured program is not owned by the upgradeable BPF loader.");
  }

  const programDataAddress = deriveProgramDataAddress(configuration.programId);
  const programData = await getConnection().getAccountInfo(programDataAddress);
  if (!programData || !programData.owner.equals(UPGRADEABLE_LOADER_ID) || programData.data.length < 13) {
    throw new Error("The deployed program data account is missing or malformed.");
  }
  if (programData.data.readUInt32LE(0) !== 3) {
    throw new Error("The deployed program data account has an unexpected loader state.");
  }
  const authorityOption = programData.data[12];
  if (authorityOption !== 0 && authorityOption !== 1) {
    throw new Error("The deployed program data contains an invalid upgrade-authority option.");
  }
  const upgradeAuthority = authorityOption === 1
    ? new PublicKey(programData.data.subarray(13, 45)).toBase58()
    : null;

  return {
    status: "available",
    data: {
      programId: configuration.programId.toBase58(),
      executable: programAccount.executable,
      programDataAddress: programDataAddress.toBase58(),
      upgradeAuthority,
      platformConfiguration: await fetchPlatformConfiguration(),
    },
  };
}
