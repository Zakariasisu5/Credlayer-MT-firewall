import { useEffect, useState } from "react";
import type { ResourceState, ServiceResult } from "../services/types";
import { isEmptyResult } from "../services/types";

type ServiceLoader<T> = () => ServiceResult<T> | Promise<ServiceResult<T>>;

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
): ResourceState<T> {
  const [state, setState] = useState<ResourceState<T>>({ status: "initial" });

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
  }, [load]);

  return state;
}
