"use client";
import { useCallback, useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { toast, Toaster } from "sonner";
import "@solana/wallet-adapter-react-ui/styles.css";
import { SOLANA_RPC_URL } from "@/lib/solana/constants";
import { getWalletErrorMessage } from "@/lib/solana/wallet";

export function Providers({ children }: { children: React.ReactNode }) {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  const handleWalletError = useCallback((error: Error) => {
    toast.error(getWalletErrorMessage(error));
  }, []);

  return (
    <ConnectionProvider endpoint={SOLANA_RPC_URL}>
      <WalletProvider wallets={wallets} onError={handleWalletError}>
        <WalletModalProvider>{children}<Toaster theme="dark" position="top-center" /></WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
