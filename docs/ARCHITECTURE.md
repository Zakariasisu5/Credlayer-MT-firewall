# Architecture

## Components
- **Program** (`programs/credlayer`): `constants`, `state`, `errors`, `events`, `contexts` (account validation), `utils` (pure validation), `lib` (instruction logic).
- **SDK** (`sdk/`): PDA derivation, account readers, instruction builders, error mapping, evidence hashing.
- **Tests** (`tests/`): Anchor/mocha suite against a local validator.

## Account model
One global `PlatformConfig`; per-market `MarketAccount`; per-wallet `WalletRiskAttestation` (latest only, versioned); per-alert `MarketIntegrityAlert`; `ReporterAccount` whitelist. All are PDAs, so addresses are derivable off-chain with no indexer.

## Trust model
| Role | Powers |
|---|---|
| Admin (upgrade authority at init) | pause, rotate authority, manage reporters, revoke, update any market policy/alert status |
| Authority | publish, update, revoke attestations |
| Market operator | update own market policy and alert status |
| Reporter | submit alerts to active markets |

## Eligibility semantics
Eligible iff market active, attestation PDA matches wallet, not revoked, `now < expires_at`, `risk_score <= maximum_risk_score`. Returned as instruction return data and in `MarketEligibilityChecked` (reason 0-4).

## Consuming from another program (untested sketch)
```toml
credlayer = { path = "../credlayer", features = ["cpi"] }
```
```rust
let cpi_ctx = CpiContext::new(
    ctx.accounts.credlayer_program.to_account_info(),
    credlayer::cpi::accounts::CheckMarketEligibility {
        platform_config: ..., market: ..., wallet: ..., attestation: ...,
    },
);
let eligible: bool = credlayer::cpi::check_market_eligibility(cpi_ctx)?.get();
require!(eligible, MyError::WalletNotEligible);
```
A consumer must also verify it is calling the real CredLayer program ID.

## Compute and rent
Accounts are fixed-size (`InitSpace`). No loops over unbounded data; every instruction does O(1) work.
