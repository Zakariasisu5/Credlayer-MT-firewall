"use client";
import { useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { Toaster } from "sonner";
import "@solana/wallet-adapter-react-ui/styles.css";
const ENDPOINT = process.env.NEXT_PUBLIC_SOLANA_RPC ?? "https://api.devnet.solana.com";
export function Providers({ children }: { children: React.ReactNode }) {
  // Wallet Standard wallets are auto-detected; these two add mobile deep-link support.
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint={ENDPOINT}>
      <WalletProvider wallets={wallets} autoConnect onError={(e) => console.warn(e.message)}>
        <WalletModalProvider>{children}<Toaster theme="dark" position="top-center" /></WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
