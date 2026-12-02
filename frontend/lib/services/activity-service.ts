import type { ActivityRecord } from "../solana/types";
import { getConnection } from "../solana/connection";
import { requireProgramId } from "../solana/program";
import type { ServiceResult } from "./types";

export async function getActivity(): Promise<ServiceResult<ActivityRecord[]>> {
  const signatures = await getConnection().getSignaturesForAddress(
    requireProgramId(),
    { limit: 25 },
  );
  return {
    status: "available",
    data: signatures.map((signature) => ({
      signature: signature.signature,
      slot: signature.slot,
      blockTime: signature.blockTime ?? null,
      confirmationStatus: signature.confirmationStatus ?? "unknown",
      failed: signature.err !== null,
    })),
  };
}
