import { PublicKey, type ParsedTransactionWithMeta } from "@solana/web3.js";
import type { ActivityRecord } from "../solana/types";
import { getConnection } from "../solana/connection";
import { requireProgramId } from "../solana/program";
import type { ServiceResult } from "./types";

const INSTRUCTION_DISCRIMINATORS: Record<string, string> = {
  "77c9652d4b7a5903": "initialize_platform",
  "18a3b7b991f32492": "register_market",
  "29babfa608505b81": "submit_wallet_attestation",
  "36b040a8c81a967c": "update_wallet_attestation",
  "145d8b34a0188145": "submit_market_alert",
  "7908b95b08149cfe": "update_alert_status",
  "c049a97f56e50400": "update_market_policy",
  "9e990c06d929fc9d": "add_reporter",
  "81fe2d277bbe7cbb": "set_reporter_active",
  "5b3c7dc0b0e1a6da": "set_paused",
  "202e401c954bf358": "update_authority",
  "036a78d07bfc01be": "set_attestation_ttl",
  "cac947c74080089c": "revoke_wallet_attestation",
  "a1f1a81af49d6ea1": "check_market_eligibility",
};

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function decodeBase58(value: string): Uint8Array {
  let number = BigInt(0);
  for (const character of value) {
    const digit = BASE58.indexOf(character);
    if (digit < 0) throw new Error("Transaction contains invalid base58 instruction data.");
    number = number * BigInt(58) + BigInt(digit);
  }
  const bytes: number[] = [];
  while (number > BigInt(0)) {
    bytes.unshift(Number(number & BigInt(255)));
    number >>= BigInt(8);
  }
  for (const character of value) {
    if (character !== "1") break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

function identifyInstruction(transaction: ParsedTransactionWithMeta | null, programId: PublicKey) {
  if (!transaction) {
    return { instructionName: null, relatedAddress: null, relatedEntity: null };
  }
  for (const instruction of transaction.transaction.message.instructions) {
    if (!("data" in instruction) || !instruction.programId.equals(programId)) continue;
    const data = decodeBase58(instruction.data);
    const instructionName = INSTRUCTION_DISCRIMINATORS[
      Array.from(data.subarray(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("")
    ];
    if (!instructionName) continue;

    const account = (index: number) => instruction.accounts[index]?.toBase58() ?? null;
    if (instructionName === "register_market") {
      return { instructionName, relatedEntity: "Market", relatedAddress: account(2) };
    }
    if (instructionName === "submit_wallet_attestation") {
      const address = data.length >= 40
        ? new PublicKey(data.subarray(8, 40)).toBase58()
        : null;
      return { instructionName, relatedEntity: "Wallet", relatedAddress: address };
    }
    if (instructionName === "update_wallet_attestation") {
      return { instructionName, relatedEntity: "Wallet attestation", relatedAddress: account(2) };
    }
    if (instructionName === "submit_market_alert") {
      return { instructionName, relatedEntity: "Market", relatedAddress: account(3) };
    }
    if (instructionName === "update_alert_status") {
      return { instructionName, relatedEntity: "Market", relatedAddress: account(2) };
    }
    if (instructionName === "update_market_policy") {
      return { instructionName, relatedEntity: "Market", relatedAddress: account(2) };
    }
    return { instructionName, relatedEntity: null, relatedAddress: null };
  }
  return { instructionName: null, relatedAddress: null, relatedEntity: null };
}

export async function getActivity(): Promise<ServiceResult<ActivityRecord[]>> {
  const connection = getConnection();
  const programId = requireProgramId();
  const signatures = await connection.getSignaturesForAddress(programId, { limit: 25 });
  const records = await Promise.all(signatures.map(async (signature) => {
    const transaction = await connection.getParsedTransaction(signature.signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    const details = identifyInstruction(transaction, programId);
    return {
      signature: signature.signature,
      slot: signature.slot,
      blockTime: signature.blockTime ?? transaction?.blockTime ?? null,
      confirmationStatus: signature.confirmationStatus ?? "unknown",
      failed: signature.err !== null,
      ...details,
    };
  }));
  return {
    status: "available",
    data: records,
  };
}
