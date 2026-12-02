import { useCallback } from "react";
import { getProgramStatus } from "../services/program-service";
import { useServiceResource } from "./use-service-resource";

export function useProgramStatus() {
  const load = useCallback(() => getProgramStatus(), []);
  return useServiceResource(load);
}
