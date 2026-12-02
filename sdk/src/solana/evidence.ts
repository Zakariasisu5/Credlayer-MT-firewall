import type { Bytes32 } from "./types";

/**
 * Evidence hash = SHA-256 over the UTF-8 bytes of the canonical JSON of the off-chain report.
 * Canonical JSON: object keys sorted lexicographically at every level, no whitespace, arrays keep order,
 * no undefined values, numbers as plain JSON numbers (no NaN/Infinity). Anyone holding the report can recompute and compare.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) throw new TypeError("Non-finite number in evidence report");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
}

export async function sha256Bytes(text: string): Promise<Bytes32> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest));
}

export const hashEvidence = (report: unknown): Promise<Bytes32> => sha256Bytes(canonicalJson(report));
/** 32-byte market identifier derived from an off-chain market key (e.g. an operator's market slug). */
export const marketIdFromString = (key: string): Promise<Bytes32> => sha256Bytes(key);
