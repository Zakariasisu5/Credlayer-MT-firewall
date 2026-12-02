import { AnchorProvider, Program, type Idl, type Wallet } from "@coral-xyz/anchor";
import { Keypair, PublicKey, type Connection, type Transaction, type VersionedTransaction } from "@solana/web3.js";
import idlJson from "../idl/credlayer.json";
import { getConnection } from "./connection";

/** Wallet that can never sign. Used for read-only access to program accounts. */
class ReadOnlyWallet implements Wallet {
  readonly publicKey = Keypair.generate().publicKey;
  readonly payer = Keypair.generate();
  async signTransaction<T extends Transaction | VersionedTransaction>(): Promise<T> { throw new Error("Read-only wallet cannot sign"); }
  async signAllTransactions<T extends Transaction | VersionedTransaction>(): Promise<T[]> { throw new Error("Read-only wallet cannot sign"); }
}

function loadIdl(): Idl {
  const idl = idlJson as unknown as Idl;
  if (!("instructions" in idl)) throw new Error("lib/idl/credlayer.json is a placeholder. Run `anchor build && npm run sync-idl`.");
  return idl;
}

export type CredLayerProgram = Program<Idl>;

/** Pass the connected wallet (e.g. from useAnchorWallet) to build transactions the user signs. */
export function getProgram(wallet?: Wallet, connection: Connection = getConnection()): CredLayerProgram {
  const provider = new AnchorProvider(connection, wallet ?? new ReadOnlyWallet(), { commitment: "confirmed" });
  return new Program(loadIdl(), provider);
}

export const programKey = (p: CredLayerProgram): PublicKey => p.programId;
