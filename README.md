# CredLayer Solana Programs

On-chain attestation and alert registry for prediction-market integrity. A trusted authority publishes wallet risk attestations; markets set a maximum risk score; anyone can check eligibility on-chain. Blockchain only: no frontend, no backend.

> **Status: not yet compiled, tested or deployed.** The code was written in an environment without Rust/Solana tooling or Devnet access. The TypeScript SDK type-checks; the Rust program and Anchor tests have not been run. Expect small fixes on the first `anchor build`.

| | |
|---|---|
| Program ID (generated locally, **not deployed**) | `FKeAddByFXGKFjvASenZdTmfAVkZTuoN8SA5gQGbQ4Vq` |
| Framework | Anchor 0.31.1, Rust, Solana (Agave 2.1.x) |
| Layout | `programs/credlayer` (program), `sdk/` (TypeScript client), `tests/` (Anchor tests), `docs/` |

`target/deploy/credlayer-keypair.json` is the program's deploy keypair. Keep it private and generate a fresh one for mainnet.

## Quick start
```bash
npm install
make build && make idl      # anchor build, then copy IDL into sdk/src/idl
make test                   # anchor test on a local validator
make lint                   # cargo fmt + clippy
solana config set --url devnet && solana airdrop 2
make devnet-deploy
AUTHORITY_PUBKEY=<pubkey> make init-platform   # wallet must be the program upgrade authority
```
If the build reports a program-ID mismatch, run `anchor keys sync`.

## Design in one paragraph
Three privileged roles plus whitelisted reporters: **admin** (upgrade authority, pause, reporters, authority rotation), **authority** (publishes/updates attestations), **market operator** (policy and alert status for its market). Only a 32-byte evidence hash is stored on-chain; the report lives off-chain. Eligibility is a pure read: not revoked, `now < expires_at`, `score <= threshold`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SECURITY.md](docs/SECURITY.md).

## Accounts and PDA seeds
| Account | Seeds | Purpose |
|---|---|---|
| PlatformConfig | `["platform_config"]` | admin, authority, paused, max attestation lifetime |
| MarketAccount | `["market", market_id(32)]` | operator, threshold (default 30), active flag |
| WalletRiskAttestation | `["wallet_risk", wallet]` | latest score, class, evidence hash, expiry, revoked, version |
| MarketIntegrityAlert | `["market_alert", market_id(32), alert_id u64 LE]` | severity 0-4, type 0-4, status 0-2, audit fields |
| ReporterAccount | `["reporter", reporter]` | whitelisted alert reporters |

Risk classes: 0-29 Low, 30-59 Medium, 60-100 High (higher = riskier).

## Instructions
`initialize_platform` · `update_authority` · `set_paused` · `set_attestation_ttl` · `add_reporter` · `set_reporter_active` · `register_market` · `update_market_policy` · `submit_wallet_attestation` · `update_wallet_attestation` · `revoke_wallet_attestation` · `submit_market_alert` · `update_alert_status` · `check_market_eligibility`

## Events
PlatformInitialized, AuthorityUpdated, PlatformPauseChanged, ReporterStatusChanged, MarketRegistered, MarketPolicyUpdated, WalletAttestationSubmitted, WalletAttestationUpdated, WalletAttestationRevoked, MarketAlertSubmitted, MarketAlertStatusUpdated, MarketEligibilityChecked.

## Errors (6000+, in order)
Unauthorized, PlatformPaused, InvalidAuthority, InvalidMarketId, InvalidRiskScore, InvalidThreshold, InvalidClassification, InvalidEvidenceHash, InvalidExpiry, ExpiryTooFar, InvalidWallet, AttestationRevoked, AlreadyRevoked, MarketInactive, InvalidSeverity, InvalidAlertType, InvalidStatusTransition, ReporterNotActive, AlertMarketMismatch, WalletMismatch, MathOverflow, NothingToUpdate, InvalidTtl.

## Evidence hash
`SHA-256(UTF-8(canonicalJson(report)))`: object keys sorted at every level, no whitespace, array order preserved, undefined omitted. Reference implementation: `sdk/src/solana/evidence.ts`.

## SDK
```ts
import { getProgram, fetchMarkets, markets, eligibility, marketIdFromString, describeError } from "@credlayer/sdk";

const ro = getProgram();                                   // read-only
const all = await fetchMarkets(ro);
const program = getProgram(wallet);                        // wallet signs
const id = await marketIdFromString("my-market");
await markets.registerMarket(program, id, id);             // threshold defaults to 30
const ok = await eligibility.checkMarketEligibility(program, id, walletPubkey);
```
Env overrides: `CREDLAYER_PROGRAM_ID`, `CREDLAYER_RPC_URL`. Run `make idl` first; the bundled `sdk/src/idl/credlayer.json` is a placeholder.

## Known limitations
- Attestations prove who asserted what, not that a wallet is malicious. Trust is in the authority.
- `check_market_eligibility` is a policy check; other programs must CPI into it to enforce anything.
- Anyone can register a market and becomes its operator. Add an allow-list for curated deployments.
- No un-revoke: updates to a revoked attestation are rejected.
- Authority key must be held server-side or in a multisig; no signer service is included.
- Not audited.
