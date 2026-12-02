import { getMarkets } from "../services/market-service";
import { useServiceResource } from "./use-service-resource";

export function useMarkets() {
  return useServiceResource(getMarkets);
}
