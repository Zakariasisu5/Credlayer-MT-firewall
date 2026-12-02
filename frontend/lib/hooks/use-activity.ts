import { getActivity } from "../services/activity-service";
import { useServiceResource } from "./use-service-resource";

export function useActivity() {
  return useServiceResource(getActivity);
}
