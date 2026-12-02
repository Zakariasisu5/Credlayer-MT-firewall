# CredLayer — Market Integrity Firewall

CredLayer is a read-only Next.js frontend for the deployed CredLayer Solana program. It reads program status, registered markets, wallet attestations, alerts, and recent program transactions from the selected RPC. It does not submit transactions, request signatures, or invent data. Market names are not stored on-chain; the UI presents the recorded market identifier and name hash.

## Run locally

```powershell
npm install
npm run dev
```

## Solana configuration

Configure public browser settings with:

- `NEXT_PUBLIC_SOLANA_NETWORK`: `devnet` (default), `mainnet-beta`, `testnet`, or `localnet`.
- `NEXT_PUBLIC_SOLANA_RPC`: optional RPC endpoint; defaults to the public endpoint for the selected network.
- `NEXT_PUBLIC_CREDLAYER_PROGRAM_ID`: deployed program address.
- `NEXT_PUBLIC_CREDLAYER_WALLET_ADDRESS`: optional read-only default wallet lookup. This does not connect or represent a signed-in wallet.

RPC endpoints and program addresses are public. Never put private keys, authority keypairs, or server credentials in `NEXT_PUBLIC_*` variables. Do not configure a custom RPC endpoint with a network label that does not match it.

Wallet Standard-compatible wallets are discovered by the Solana wallet adapter. Phantom and Solflare adapters remain configured for supported desktop and mobile flows. Wallet connection is user-initiated; transactions are not created or signed by this frontend.

Copy `.env.example` to `.env.local` for local development. The configured Devnet program is read-only. A missing platform configuration or missing records is shown as an empty state; it is not interpreted as low risk or a successful initialization.

## Integration boundaries

The read services use the supplied Anchor IDL account layouts and only perform RPC reads. Transaction-writing operations remain out of scope. The source `declare_id!` and Anchor configuration use a different program ID than the deployed Devnet ID configured in `.env.example`; confirm/synchronize those before rebuilding or deploying the contract. The deployed program currently has no initialized platform configuration or CredLayer records.

## Validation

```powershell
npm run typecheck
npm run lint
npm run build
```
