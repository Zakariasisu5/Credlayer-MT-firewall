// Usage (after deploy): ANCHOR_PROVIDER_URL=https://api.devnet.solana.com ANCHOR_WALLET=~/.config/solana/id.json \
//   AUTHORITY_PUBKEY=<pubkey> npx ts-node -P tests/tsconfig.json scripts/init-platform.ts
// The ANCHOR_WALLET must be the program's upgrade authority (it becomes the platform admin).
import * as anchor from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";

async function main() {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.credlayer as anchor.Program;
  const authority = process.env.AUTHORITY_PUBKEY;
  if (!authority) throw new Error("Set AUTHORITY_PUBKEY");
  const [platformConfig] = PublicKey.findProgramAddressSync([Buffer.from("platform_config")], program.programId);
  const [programData] = PublicKey.findProgramAddressSync([program.programId.toBuffer()], new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"));
  const sig = await program.methods.initializePlatform(new PublicKey(authority))
    .accountsPartial({ admin: provider.wallet.publicKey, platformConfig, program: program.programId, programData, systemProgram: SystemProgram.programId }).rpc();
  console.log("PlatformConfig:", platformConfig.toBase58());
  console.log("Signature:", sig);
}
main().catch((e) => { console.error(e); process.exit(1); });
