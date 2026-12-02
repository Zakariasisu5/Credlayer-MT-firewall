# CredLayer — Market Integrity Firewall (frontend only)
Next.js 14 App Router, TypeScript, Tailwind, Solana Wallet Adapter (Wallet Standard auto-detect + Phantom/Solflare mobile), Recharts, Sonner, Zod.
## Run
`npm install && npm run dev` · production: `npm run build && npm start`
Optional env: `NEXT_PUBLIC_SOLANA_RPC` (defaults to devnet).
## Demo-mode limits
All markets, alerts, scores and activity come from `lib/demo.ts` or are generated locally and are labelled DEMO/SIMULATED. No RPC reads, signatures or backend calls happen. Wallet connection is real and requires user approval. Alert status changes live in React state only.
