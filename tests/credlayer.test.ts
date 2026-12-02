import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { assert } from "chai";
import { createHash } from "crypto";
import { Credlayer } from "../target/types/credlayer";

const provider = anchor.AnchorProvider.env();
anchor.setProvider(provider);
const program = anchor.workspace.credlayer as Program<Credlayer>;
const conn = provider.connection;
const admin = (provider.wallet as anchor.Wallet).payer; // also the upgrade authority on localnet

const sha = (s: string) => Array.from(createHash("sha256").update(s).digest());
const pda = (seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, program.programId)[0];
const platformPda = pda([Buffer.from("platform_config")]);
const marketPda = (id: number[]) => pda([Buffer.from("market"), Buffer.from(id)]);
const walletPda = (w: PublicKey) => pda([Buffer.from("wallet_risk"), w.toBuffer()]);
const reporterPda = (w: PublicKey) => pda([Buffer.from("reporter"), w.toBuffer()]);
const alertPda = (id: number[], n: number) => pda([Buffer.from("market_alert"), Buffer.from(id), new BN(n).toArrayLike(Buffer, "le", 8)]);
const [programData] = PublicKey.findProgramAddressSync([program.programId.toBuffer()], new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"));

async function fund(kp: Keypair) {
  const sig = await conn.requestAirdrop(kp.publicKey, 5 * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, "confirmed");
  return kp;
}
async function chainNow(): Promise<number> {
  return (await conn.getBlockTime(await conn.getSlot("confirmed"))) as number;
}
async function expectErr(p: Promise<unknown>, name: string) {
  try { await p; } catch (e) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const x = e as any;
    const text = [x?.error?.errorCode?.code, x?.message, ...(x?.logs ?? []), ...(x?.transactionLogs ?? [])].join(" ");
    assert.include(text, name, `expected ${name}, got: ${text.slice(0, 400)}`);
    return;
  }
  assert.fail(`expected failure ${name}`);
}

describe("credlayer", () => {
  let authority: Keypair, operator: Keypair, reporter: Keypair, stranger: Keypair;
  const marketId = sha("market-A");
  const inactiveId = sha("market-B");
  const day = 24 * 3600;

  const attest = (wallet: PublicKey, score: number, cls: number, ttl: number, signer: Keypair = authority) =>
    chainNow().then((now) =>
      program.methods.submitWalletAttestation(wallet, score, cls, sha("evidence-" + wallet.toBase58()), new BN(now + ttl))
        .accountsPartial({ authority: signer.publicKey, platformConfig: platformPda, attestation: walletPda(wallet), systemProgram: SystemProgram.programId })
        .signers([signer]).rpc());
  const classOf = (s: number) => (s <= 29 ? 0 : s <= 59 ? 1 : 2);
  const eligible = (wallet: PublicKey, id = marketId) =>
    program.methods.checkMarketEligibility()
      .accountsPartial({ platformConfig: platformPda, market: marketPda(id), wallet, attestation: walletPda(wallet) }).view();

  before(async () => {
    [authority, operator, reporter, stranger] = await Promise.all([1, 2, 3, 4].map(() => fund(Keypair.generate())));
  });

  describe("platform", () => {
    it("rejects initialization by a non-upgrade-authority", async () => {
      await expectErr(program.methods.initializePlatform(authority.publicKey)
        .accountsPartial({ admin: stranger.publicKey, platformConfig: platformPda, program: program.programId, programData, systemProgram: SystemProgram.programId })
        .signers([stranger]).rpc(), "Unauthorized");
    });
    it("initializes", async () => {
      await program.methods.initializePlatform(authority.publicKey)
        .accountsPartial({ admin: admin.publicKey, platformConfig: platformPda, program: program.programId, programData, systemProgram: SystemProgram.programId }).rpc();
      const cfg = await program.account.platformConfig.fetch(platformPda);
      assert.equal(cfg.admin.toBase58(), admin.publicKey.toBase58());
      assert.equal(cfg.authority.toBase58(), authority.publicKey.toBase58());
      assert.isTrue(cfg.initialized);
      assert.isFalse(cfg.paused);
    });
    it("rejects duplicate initialization", async () => {
      let failed = false;
      try {
        await program.methods.initializePlatform(authority.publicKey)
          .accountsPartial({ admin: admin.publicKey, platformConfig: platformPda, program: program.programId, programData, systemProgram: SystemProgram.programId }).rpc();
      } catch { failed = true; }
      assert.isTrue(failed);
    });
    it("rejects unauthorized authority update", async () => {
      await expectErr(program.methods.updateAuthority(stranger.publicKey)
        .accountsPartial({ admin: stranger.publicKey, platformConfig: platformPda }).signers([stranger]).rpc(), "Unauthorized");
    });
    it("updates authority (admin) and restores it", async () => {
      await program.methods.updateAuthority(stranger.publicKey).accountsPartial({ admin: admin.publicKey, platformConfig: platformPda }).rpc();
      assert.equal((await program.account.platformConfig.fetch(platformPda)).authority.toBase58(), stranger.publicKey.toBase58());
      await program.methods.updateAuthority(authority.publicKey).accountsPartial({ admin: admin.publicKey, platformConfig: platformPda }).rpc();
    });
    it("registers a reporter", async () => {
      await program.methods.addReporter()
        .accountsPartial({ admin: admin.publicKey, platformConfig: platformPda, reporterWallet: reporter.publicKey, reporterAccount: reporterPda(reporter.publicKey), systemProgram: SystemProgram.programId }).rpc();
      assert.isTrue((await program.account.reporterAccount.fetch(reporterPda(reporter.publicKey))).active);
    });
  });

  describe("markets", () => {
    it("registers a market with the default threshold of 30", async () => {
      await program.methods.registerMarket(marketId, sha("Will X happen?"), null)
        .accountsPartial({ operator: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId), systemProgram: SystemProgram.programId })
        .signers([operator]).rpc();
      const m = await program.account.marketAccount.fetch(marketPda(marketId));
      assert.equal(m.maximumRiskScore, 30);
      assert.isTrue(m.isActive);
    });
    it("rejects duplicate registration", async () => {
      let failed = false;
      try {
        await program.methods.registerMarket(marketId, sha("dup"), null)
          .accountsPartial({ operator: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId), systemProgram: SystemProgram.programId })
          .signers([operator]).rpc();
      } catch { failed = true; }
      assert.isTrue(failed);
    });
    it("rejects an invalid threshold", async () => {
      await expectErr(program.methods.registerMarket(inactiveId, sha("B"), 101)
        .accountsPartial({ operator: operator.publicKey, platformConfig: platformPda, market: marketPda(inactiveId), systemProgram: SystemProgram.programId })
        .signers([operator]).rpc(), "InvalidThreshold");
    });
    it("rejects an all-zero market id", async () => {
      const zero = new Array(32).fill(0);
      await expectErr(program.methods.registerMarket(zero, sha("Z"), null)
        .accountsPartial({ operator: operator.publicKey, platformConfig: platformPda, market: marketPda(zero), systemProgram: SystemProgram.programId })
        .signers([operator]).rpc(), "InvalidMarketId");
    });
    it("rejects unauthorized policy update", async () => {
      await expectErr(program.methods.updateMarketPolicy(10, null)
        .accountsPartial({ signer: stranger.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([stranger]).rpc(), "Unauthorized");
    });
    it("rejects an out-of-range threshold on update", async () => {
      await expectErr(program.methods.updateMarketPolicy(101, null)
        .accountsPartial({ signer: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([operator]).rpc(), "InvalidThreshold");
    });
    it("lets the operator update the policy", async () => {
      await program.methods.updateMarketPolicy(30, true)
        .accountsPartial({ signer: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([operator]).rpc();
    });
  });

  describe("attestations", () => {
    const w = Keypair.generate().publicKey;
    it("accepts a valid attestation", async () => {
      await attest(w, 18, 0, day);
      const a = await program.account.walletRiskAttestation.fetch(walletPda(w));
      assert.equal(a.riskScore, 18);
      assert.equal(a.assessmentVersion, 1);
      assert.isFalse(a.revoked);
    });
    it("rejects an unauthorized attestor", async () => {
      await expectErr(attest(Keypair.generate().publicKey, 10, 0, day, stranger), "Unauthorized");
    });
    it("rejects an invalid score", async () => {
      await expectErr(attest(Keypair.generate().publicKey, 101, 2, day), "InvalidRiskScore");
    });
    it("rejects an incorrect classification", async () => {
      await expectErr(attest(Keypair.generate().publicKey, 45, 0, day), "InvalidClassification");
    });
    it("rejects an expiry in the past or too far ahead", async () => {
      await expectErr(attest(Keypair.generate().publicKey, 10, 0, -10), "InvalidExpiry");
      await expectErr(attest(Keypair.generate().publicKey, 10, 0, 400 * day), "ExpiryTooFar");
    });
    it("accepts a valid update and bumps the version", async () => {
      await program.methods.updateWalletAttestation(35, 1, sha("evidence-v2"), new BN((await chainNow()) + day))
        .accountsPartial({ authority: authority.publicKey, platformConfig: platformPda, attestation: walletPda(w) }).signers([authority]).rpc();
      const a = await program.account.walletRiskAttestation.fetch(walletPda(w));
      assert.equal(a.riskScore, 35);
      assert.equal(a.assessmentVersion, 2);
    });
    it("rejects an unauthorized update", async () => {
      await expectErr(program.methods.updateWalletAttestation(5, 0, sha("x"), new BN((await chainNow()) + day))
        .accountsPartial({ authority: stranger.publicKey, platformConfig: platformPda, attestation: walletPda(w) }).signers([stranger]).rpc(), "Unauthorized");
    });
    it("revokes, rejects double revoke, and rejects updates after revoke", async () => {
      await program.methods.revokeWalletAttestation().accountsPartial({ signer: authority.publicKey, platformConfig: platformPda, attestation: walletPda(w) }).signers([authority]).rpc();
      assert.isTrue((await program.account.walletRiskAttestation.fetch(walletPda(w))).revoked);
      await expectErr(program.methods.revokeWalletAttestation().accountsPartial({ signer: admin.publicKey, platformConfig: platformPda, attestation: walletPda(w) }).rpc(), "AlreadyRevoked");
      await expectErr(program.methods.updateWalletAttestation(5, 0, sha("y"), new BN((await chainNow()) + day))
        .accountsPartial({ authority: authority.publicKey, platformConfig: platformPda, attestation: walletPda(w) }).signers([authority]).rpc(), "AttestationRevoked");
    });
    it("rejects revocation by a stranger", async () => {
      const v = Keypair.generate().publicKey;
      await attest(v, 20, 0, day);
      await expectErr(program.methods.revokeWalletAttestation().accountsPartial({ signer: stranger.publicKey, platformConfig: platformPda, attestation: walletPda(v) }).signers([stranger]).rpc(), "Unauthorized");
    });
  });

  describe("alerts", () => {
    const send = (n: number, sev: number, type: number, signer: Keypair = reporter) =>
      program.methods.submitMarketAlert(new BN(n), sev, type, sha("alert-" + n))
        .accountsPartial({ reporter: signer.publicKey, platformConfig: platformPda, reporterAccount: reporterPda(signer.publicKey), market: marketPda(marketId), alert: alertPda(marketId, n), systemProgram: SystemProgram.programId })
        .signers([signer]).rpc();
    const status = (n: number, s: number, signer: Keypair = operator) =>
      program.methods.updateAlertStatus(s)
        .accountsPartial({ signer: signer.publicKey, platformConfig: platformPda, market: marketPda(marketId), alert: alertPda(marketId, n) }).signers([signer]).rpc();

    it("accepts a valid alert", async () => {
      await send(1, 3, 0);
      const a = await program.account.marketIntegrityAlert.fetch(alertPda(marketId, 1));
      assert.equal(a.status, 0);
      assert.equal(a.severity, 3);
    });
    it("rejects duplicate alert ids", async () => {
      let failed = false;
      try { await send(1, 3, 0); } catch { failed = true; }
      assert.isTrue(failed);
    });
    it("rejects an unregistered reporter", async () => {
      let failed = false;
      try { await send(2, 1, 1, stranger); } catch { failed = true; }
      assert.isTrue(failed);
    });
    it("rejects an invalid alert type and severity", async () => {
      await expectErr(send(3, 1, 5), "InvalidAlertType");
      await expectErr(send(4, 5, 1), "InvalidSeverity");
    });
    it("rejects status changes from a stranger", async () => {
      await expectErr(status(1, 1, stranger), "Unauthorized");
    });
    it("accepts New -> Under Review and Under Review -> Resolved", async () => {
      await status(1, 1);
      assert.equal((await program.account.marketIntegrityAlert.fetch(alertPda(marketId, 1))).status, 1);
      await status(1, 2);
      const a = await program.account.marketIntegrityAlert.fetch(alertPda(marketId, 1));
      assert.equal(a.status, 2);
      assert.equal(a.resolvedBy.toBase58(), operator.publicKey.toBase58());
    });
    it("rejects invalid transitions", async () => {
      await expectErr(status(1, 1), "InvalidStatusTransition"); // Resolved -> Under Review
      await expectErr(status(1, 2), "InvalidStatusTransition"); // Resolved -> Resolved
      await send(5, 2, 4);
      await expectErr(status(5, 0), "InvalidStatusTransition"); // New -> New
    });
    it("rejects a deactivated reporter", async () => {
      await program.methods.setReporterActive(false).accountsPartial({ admin: admin.publicKey, platformConfig: platformPda, reporterAccount: reporterPda(reporter.publicKey) }).rpc();
      await expectErr(send(6, 1, 1), "ReporterNotActive");
      await program.methods.setReporterActive(true).accountsPartial({ admin: admin.publicKey, platformConfig: platformPda, reporterAccount: reporterPda(reporter.publicKey) }).rpc();
    });
  });

  describe("eligibility (market threshold 30)", () => {
    for (const [score, expected] of [[18, true], [29, true], [30, true], [31, false]] as const) {
      it(`score ${score} -> ${expected ? "eligible" : "ineligible"}`, async () => {
        const w = Keypair.generate().publicKey;
        await attest(w, score, classOf(score), day);
        assert.equal(await eligible(w), expected);
      });
    }
    it("expired attestation -> ineligible", async () => {
      const w = Keypair.generate().publicKey;
      await attest(w, 10, 0, 3);
      for (let i = 0; i < 30 && (await chainNow()) < (await program.account.walletRiskAttestation.fetch(walletPda(w))).expiresAt.toNumber(); i++) {
        await new Promise((r) => setTimeout(r, 1000));
      }
      assert.isFalse(await eligible(w));
    });
    it("revoked attestation -> ineligible", async () => {
      const w = Keypair.generate().publicKey;
      await attest(w, 10, 0, day);
      await program.methods.revokeWalletAttestation().accountsPartial({ signer: authority.publicKey, platformConfig: platformPda, attestation: walletPda(w) }).signers([authority]).rpc();
      assert.isFalse(await eligible(w));
    });
    it("rejects a mismatched attestation PDA", async () => {
      const a = Keypair.generate().publicKey, b = Keypair.generate().publicKey;
      await attest(a, 10, 0, day);
      await expectErr(program.methods.checkMarketEligibility()
        .accountsPartial({ platformConfig: platformPda, market: marketPda(marketId), wallet: b, attestation: walletPda(a) }).view(), "ConstraintSeeds");
    });
    it("rejects a wallet with no attestation", async () => {
      const c = Keypair.generate().publicKey;
      await expectErr(eligible(c), "AccountNotInitialized");
    });
    it("rejects an inactive market", async () => {
      const w = Keypair.generate().publicKey;
      await attest(w, 10, 0, day);
      await program.methods.updateMarketPolicy(null, false).accountsPartial({ signer: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([operator]).rpc();
      await expectErr(eligible(w), "MarketInactive");
      await program.methods.updateMarketPolicy(null, true).accountsPartial({ signer: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([operator]).rpc();
    });
    it("honours a lowered threshold", async () => {
      const w = Keypair.generate().publicKey;
      await attest(w, 25, 0, day);
      await program.methods.updateMarketPolicy(20, null).accountsPartial({ signer: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([operator]).rpc();
      assert.isFalse(await eligible(w));
      await program.methods.updateMarketPolicy(30, null).accountsPartial({ signer: operator.publicKey, platformConfig: platformPda, market: marketPda(marketId) }).signers([operator]).rpc();
    });
  });

  describe("pause", () => {
    it("blocks writes while paused and resumes after", async () => {
      await expectErr(program.methods.setPaused(true).accountsPartial({ admin: stranger.publicKey, platformConfig: platformPda }).signers([stranger]).rpc(), "Unauthorized");
      await program.methods.setPaused(true).accountsPartial({ admin: admin.publicKey, platformConfig: platformPda }).rpc();
      await expectErr(attest(Keypair.generate().publicKey, 10, 0, day), "PlatformPaused");
      await program.methods.setPaused(false).accountsPartial({ admin: admin.publicKey, platformConfig: platformPda }).rpc();
      await attest(Keypair.generate().publicKey, 10, 0, day);
    });
  });
});
