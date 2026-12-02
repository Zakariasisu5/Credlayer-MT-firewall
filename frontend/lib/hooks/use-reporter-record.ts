import { useCallback } from "react";
import { getReporterRecord } from "../services/reporter-service";
import { useServiceResource } from "./use-service-resource";

export function useReporterRecord(reporterAddress: string | null) {
  const load = useCallback(() => getReporterRecord(reporterAddress), [reporterAddress]);
  return useServiceResource(load);
}
