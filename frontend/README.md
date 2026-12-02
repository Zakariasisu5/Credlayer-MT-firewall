# CredLayer — Market Integrity Firewall

CredLayer is a Next.js frontend for the deployed CredLayer Solana program. It reads program status, registered markets, wallet attestations, alerts, and recent program transactions from the selected RPC. Writes are available only through explicit user actions that require wallet approval; the app never auto-signs transactions or invents data. Market names are not stored on-chain; the UI presents the recorded market identifier and name hash.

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

Copy `.env.example` to `.env.local` for local development. The configured Devnet RPC is used for reads; any write requires a connected wallet and explicit approval. A missing platform configuration or missing records is shown as an empty state; it is not interpreted as low risk or a successful initialization.

## Integration boundaries

Read services use the supplied Anchor IDL account layouts. Write instructions and permissions match the Rust program and IDL, and always require an explicit wallet signature. Rust, Anchor configuration, the SDK default, and the frontend Devnet configuration use program ID `HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y`. The generated IDL still needs to be synchronized and reviewed before a contract upgrade. The Devnet platform must be initialized by the program upgrade authority before markets, attestations, or alerts can be written.

The dashboard offers wallet-approved initialization, market registration, assessment recording, reporter authorization, alert submission, and supported alert status updates. Each flow checks its on-chain permissions, prompts for a connected wallet signature only after an explicit submit, confirms the transaction, and verifies the resulting account. The frontend does not contain an authority keypair.

### Wallet assessment reports

On the Wallets tab, **Generate assessment report** reads up to 50 recent confirmed transactions for the entered or connected public address from the selected Solana RPC. It records the network genesis hash, transaction coverage, signatures, block times, fees, account keys, and parsed instructions. It then applies the deterministic rules in `lib/risk/wallet-risk.ts`. The score is produced only when the required current/baseline windows and rule evidence are sufficient; otherwise the report explicitly returns `INSUFFICIENT_EVIDENCE` and no score.

The initial heuristic compares 24-hour transaction frequency with the preceding 24-hour baseline, repeated direct SOL transfers, outbound funding to multiple recipients, transaction bursts within five minutes, failed-transaction rate, and concentration among direct SOL-transfer counterparties. It does not infer token-account ownership, program-specific relationships, common upstream funders, coordination, or fraud. Thresholds are screening signals, not statistically validated findings.

The SHA-256 evidence hash is calculated from a canonical JSON serialization of the complete generated report, including its raw RPC transactions and engine output, but excluding the `evidence_hash` field itself. The JSON can be downloaded for review. Only an `ASSESSED` report can be submitted as an on-chain attestation, and that still requires the configured reporting authority to explicitly approve and sign the transaction.

### Devnet end-to-end test

The repeatable E2E script sends real Devnet transactions using the local CLI keypair at `ANCHOR_WALLET`. It never uses a browser secret or embeds a key. It refuses to write unless the Devnet cluster is verified and `CREDLAYER_E2E_ENABLE_WRITES=1` is set. Initialization is a one-time platform configuration; if absent, only the deployed program upgrade authority can initialize it. The script sets the signer as admin, assessment authority, and reporter, and marks its market identifier as a test record.

Generate and download a wallet assessment report from the Wallets tab, then supply that JSON file to the E2E script. Before any write, the script re-scores the report, validates its SHA-256 hash, rejects reports older than 15 minutes or from another cluster, and confirms that the transaction observations and coverage still match the latest Devnet RPC response. The assessed wallet becomes the test wallet unless `CREDLAYER_E2E_WALLET_ADDRESS` is provided, in which case it must match the report. Use a separate test wallet, not the admin wallet. The alert evidence hash remains a separate test input because the program stores it as opaque evidence:

```powershell
$env:ANCHOR_WALLET = "$HOME\.config\solana\id.json"
$env:CREDLAYER_E2E_ENABLE_WRITES = "1"
$env:CREDLAYER_E2E_ASSESSMENT_REPORT = "$HOME\Downloads\credlayer-wallet-assessment-<wallet>.json"
$env:CREDLAYER_E2E_ALERT_EVIDENCE_HASH = "<64-hex-hash-from-test-alert-evidence>"
$env:CREDLAYER_E2E_ALERT_SEVERITY = "1"
$env:CREDLAYER_E2E_ALERT_TYPE = "1"
npm run test:devnet:e2e
```

The script refuses insufficient-evidence reports. Do not use a production wallet as the assessment target or fabricate evidence inputs. The command prints confirmed signatures and verifies the resulting accounts via Devnet RPC. To display the assessment in the frontend, set `NEXT_PUBLIC_CREDLAYER_WALLET_ADDRESS` to the report's wallet address in `.env.local` and restart the dev server; markets and alerts appear from their on-chain accounts after refresh.

## Validation

```powershell
npm run typecheck
npm run lint
npm run build
```
