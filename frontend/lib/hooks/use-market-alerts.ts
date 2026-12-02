import { getMarketAlerts } from "../services/alert-service";
import { useServiceResource } from "./use-service-resource";

export function useMarketAlerts() {
  return useServiceResource(getMarketAlerts);
}
