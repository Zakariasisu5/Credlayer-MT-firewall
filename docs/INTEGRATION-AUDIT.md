# Integration audit and implementation status

This document records verified source-level state. It is not a claim that a program is deployed, initialized, or production-ready.

## Findings from the repository

- `frontend/components/AppShell.tsx` currently describes the UI as read-only and presents the tabs as separate RPC reads. `frontend/lib/services/market-service.ts` reads only CredLayer `MarketAccount` PDAs; it does not ingest prediction-market events.
- `frontend/lib/services/wallet-service.ts` reads an existing on-chain attestation; it does not analyze wallet activity. `alert-service.ts` reads alert PDAs; no off-chain alert producer or status action is wired. `activity-service.ts` reads the latest 25 program signatures; analysis/review history is not persisted.
- There is no backend service or database in the repository. The frontend README explicitly says transaction-writing operations are out of scope.
- `sdk/src/idl/credlayer.json` is a placeholder, while the repository separately contains `idl/credlayer.json`. `scripts/sync-idl.mjs` says the generated source is `target/idl/credlayer.json`; generated artifacts are not available in this repository snapshot, so the generated SDK IDL has not been verified.
- Rust `declare_id!`, both `Anchor.toml` cluster mappings, the SDK default, and `frontend/.env.example` now use `HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y`. A Devnet RPC check confirmed this address is executable and has the configured wallet as upgrade authority; that does not prove its deployed binary matches the current source.
- Anchor instruction code and account constraints exist in `programs/credlayer/src/lib.rs` and `contexts.rs`; `tests/credlayer.test.ts` covers many permissions and transitions but requires a local validator and generated `target/` artifacts.

## Initial implementation in this branch

`frontend/lib/risk/market-risk.ts` adds deterministic scoring for normalized, source-attributed market event samples: event-volume spikes, per-wallet quantity concentration, and same-minute multi-wallet participation. Results carry bounded-sample coverage, source references, timestamps, stable IDs, and explicit non-accusatory caveats. Alerts require evidence and a configured threshold. `tests/fixtures/market-events.ts` is explicitly synthetic, and `tests/risk-engine.test.ts` covers scoring, evidence, alert thresholds, and malformed inputs.

## Still blocked / incomplete

- No prediction-market source was selected or independently verified, so this engine is not connected to live ingestion and must not be presented as live monitoring.
- No persistence, backend API, frontend wiring, server-side signer, transaction submission, or post-submit account verification has been implemented yet.
- The generated IDL remains unverified; regenerate and review it against the deployed program before relying on generated client bindings or deploying an upgrade.
- The new tests and builds have not been executed in this GitHub-only environment. Run them in a checkout with dependencies, Anchor/Solana CLI, and validator installed; do not infer passing status from the source.
