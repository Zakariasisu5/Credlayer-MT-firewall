import { getConnection } from "../solana/connection";
import { fetchPlatformConfiguration } from "../solana/accounts";
import { getProgramConfiguration } from "../solana/program";
import type { PlatformConfigurationRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export interface ProgramStatusRecord {
  programId: string;
  executable: boolean;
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
      message: "The configured program address was not found on the selected Solana network.",
    };
  }
  if (!programAccount.executable) {
    throw new Error("The configured Solana address exists but is not an executable program.");
  }

  return {
    status: "available",
    data: {
      programId: configuration.programId.toBase58(),
      executable: programAccount.executable,
      platformConfiguration: await fetchPlatformConfiguration(),
    },
  };
}
