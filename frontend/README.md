# CredLayer — Market Integrity Firewall

CredLayer is a Next.js frontend shell for future market-integrity and Solana program integrations. Market data, wallet risk analysis, alerts, attestations, and activity remain unavailable until verified sources are connected. The interface does not generate sample records or present missing values as live data.

## Run locally

```powershell
npm install
npm run dev
```

## Solana configuration

Configure public browser settings with:

- `NEXT_PUBLIC_SOLANA_NETWORK`: `devnet` (default), `mainnet-beta`, `testnet`, or `localnet`.
- `NEXT_PUBLIC_SOLANA_RPC`: optional RPC endpoint; defaults to the public endpoint for the selected network.
- `NEXT_PUBLIC_CREDLAYER_PROGRAM_ID`: set only to the actual deployed program address. No address is bundled by default.

RPC endpoints and program addresses are public. Never put private keys, authority keypairs, or server credentials in `NEXT_PUBLIC_*` variables. Do not configure a custom RPC endpoint with a network label that does not match it.

Wallet Standard-compatible wallets are discovered by the Solana wallet adapter. Phantom and Solflare adapters remain configured for supported desktop and mobile flows. Wallet connection is user-initiated; transactions are not created or signed by this frontend.

## Integration boundaries

The `lib/services/` methods currently return an explicit unavailable result. They must be connected to verified market, risk, alert, activity, and attestation data sources before the UI can report successful data. `lib/solana/program.ts` validates an explicitly configured address, but does not expose contract methods or assume an Anchor IDL exists.

## Validation

```powershell
npm run typecheck
npm run lint
npm run build
```
