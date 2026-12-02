export function decodeHex32(value: string, label: string): Uint8Array {
  const normalized = value.trim().replace(/^0x/i, "");
  if (!/^[\da-f]{64}$/i.test(normalized)) {
    throw new Error(`${label} must be exactly 64 hexadecimal characters.`);
  }
  const result = new Uint8Array(32);
  for (let index = 0; index < result.length; index += 1) {
    result[index] = Number.parseInt(normalized.slice(index * 2, index * 2 + 2), 16);
  }
  if (result.every((byte) => byte === 0)) {
    throw new Error(`${label} cannot be all zeroes.`);
  }
  return result;
}

export async function hashLabel(value: string): Promise<Uint8Array> {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error("Value cannot be empty.");
  }
  return new Uint8Array(
    await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized)),
  );
}

export function formatHex(value: Uint8Array): string {
  return Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
