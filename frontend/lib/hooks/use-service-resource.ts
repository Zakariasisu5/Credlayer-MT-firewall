import { useCallback, useEffect, useState } from "react";
import type { ResourceState, ServiceResult } from "../services/types";
import { isEmptyResult } from "../services/types";

type ServiceLoader<T> = () => ServiceResult<T> | Promise<ServiceResult<T>>;

export interface ServiceResource<T> {
  state: ResourceState<T>;
  refresh: () => void;
}

function toResourceState<T>(result: ServiceResult<T>): ResourceState<T> {
  if (result.status === "unavailable") {
    return result;
  }
  if (isEmptyResult(result.data)) {
    return { status: "empty" };
  }
  return { status: "success", data: result.data };
}

export function useServiceResource<T>(
  load: ServiceLoader<T>,
): ServiceResource<T> {
  const [state, setState] = useState<ResourceState<T>>({ status: "initial" });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let active = true;

    const handleError = (error: unknown) => {
      if (!active) return;
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "The integration request failed.",
      });
    };

    try {
      const result = load();
      if (result instanceof Promise) {
        setState({ status: "loading" });
        result
          .then((value) => {
            if (!active) return;
            setState(toResourceState(value));
          })
          .catch(handleError);
      } else {
        if (!active) return;
        setState(toResourceState(result));
      }
    } catch (error) {
      handleError(error);
    }

    return () => {
      active = false;
    };
  }, [load, revision]);

  return { state, refresh };
}
