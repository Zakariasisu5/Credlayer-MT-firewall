import type { ActivityRecord } from "../solana/types";
import type { ServiceResult } from "./types";

export function getActivity(): ServiceResult<ActivityRecord[]> {
  return {
    status: "unavailable",
    message: "On-chain activity will appear here after contract integration.",
  };
}
