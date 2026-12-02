import { PublicKey } from "@solana/web3.js";
import { decodeReporterAccount, fetchDecodedAccount } from "../solana/accounts";
import { deriveReporterAddress, requireProgramId } from "../solana/program";
import type { ReporterRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export async function getReporterRecord(
  reporterAddress: string | null,
): Promise<ServiceResult<ReporterRecord | null>> {
  if (!reporterAddress) {
    return { status: "unavailable", message: "Connect a Solana wallet to check reporter authorization." };
  }
  const reporter = new PublicKey(reporterAddress);
  const address = deriveReporterAddress(requireProgramId(), reporter);
  return {
    status: "available",
    data: await fetchDecodedAccount(address, decodeReporterAccount),
  };
}
