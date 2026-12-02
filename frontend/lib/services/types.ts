export type ServiceResult<T> =
  | { status: "available"; data: T }
  | { status: "unavailable"; message: string };

export type ResourceState<T> =
  | { status: "initial" }
  | { status: "loading" }
  | { status: "empty" }
  | { status: "success"; data: T }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

export function isEmptyResult(data: unknown): boolean {
  return data == null || (Array.isArray(data) && data.length === 0);
}
