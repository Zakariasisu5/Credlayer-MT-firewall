import { PublicKey, SystemProgram } from "@solana/web3.js";
import { platformPda, programDataPda, reporterPda } from "../solana/accounts";
import type { CredLayerProgram } from "../solana/program";

const wallet = (p: CredLayerProgram) => p.provider.publicKey as PublicKey;

/** Caller must be the program's upgrade authority. */
export const initializePlatform = (p: CredLayerProgram, authority: PublicKey) =>
  p.methods.initializePlatform(authority).accountsPartial({ admin: wallet(p), platformConfig: platformPda(p.programId), program: p.programId, programData: programDataPda(p.programId), systemProgram: SystemProgram.programId }).rpc();

export const updateAuthority = (p: CredLayerProgram, newAuthority: PublicKey) =>
  p.methods.updateAuthority(newAuthority).accountsPartial({ admin: wallet(p), platformConfig: platformPda(p.programId) }).rpc();

export const setPaused = (p: CredLayerProgram, paused: boolean) =>
  p.methods.setPaused(paused).accountsPartial({ admin: wallet(p), platformConfig: platformPda(p.programId) }).rpc();

export const addReporter = (p: CredLayerProgram, reporter: PublicKey) =>
  p.methods.addReporter().accountsPartial({ admin: wallet(p), platformConfig: platformPda(p.programId), reporterWallet: reporter, reporterAccount: reporterPda(reporter, p.programId), systemProgram: SystemProgram.programId }).rpc();

export const setReporterActive = (p: CredLayerProgram, reporter: PublicKey, active: boolean) =>
  p.methods.setReporterActive(active).accountsPartial({ admin: wallet(p), platformConfig: platformPda(p.programId), reporterAccount: reporterPda(reporter, p.programId) }).rpc();
