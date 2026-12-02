"use client";

import dynamic from "next/dynamic";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { Activity, Bell, LayoutDashboard, Search, ShieldCheck, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useActivity } from "@/lib/hooks/use-activity";
import { useMarketAlerts } from "@/lib/hooks/use-market-alerts";
import { useMarkets } from "@/lib/hooks/use-markets";
import { useWalletRisk } from "@/lib/hooks/use-wallet-risk";
import { SOLANA_NETWORK } from "@/lib/solana/constants";
import { getWalletErrorMessage } from "@/lib/solana/wallet";
import type { ResourceState } from "@/lib/services/types";
import type {
  ActivityRecord,
  MarketAlertRecord,
  MarketRecord,
  WalletRiskAssessment,
} from "@/lib/solana/types";

const WalletButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((module) => module.WalletMultiButton),
  { ssr: false },
);

const TABS = [
  ["Overview", LayoutDashboard],
  ["Markets", Store],
  ["Wallets", Search],
  ["Alerts", Bell],
  ["Activity", Activity],
] as const;
type Tab = (typeof TABS)[number][0];

function ResourcePanel<T>({
  title,
  state,
  initialMessage,
  emptyMessage,
  renderData,
}: {
  title: string;
  state: ResourceState<T>;
  initialMessage: string;
  emptyMessage: string;
  renderData: (data: T) => React.ReactNode;
}) {
  let content: React.ReactNode;
  switch (state.status) {
    case "initial":
      content = initialMessage;
      break;
    case "loading":
      content = "Loading integration data…";
      break;
    case "empty":
      content = emptyMessage;
      break;
    case "success":
      content = renderData(state.data);
      break;
    case "unavailable":
    case "error":
      content = state.message;
      break;
  }

  return (
    <section className="border border-line bg-panel p-4">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="mt-2 text-sm text-mute">{content}</div>
    </section>
  );
}

function MarketRecords({ records }: { records: MarketRecord[] }) {
  return (
    <ul className="space-y-2">
      {records.map((market) => (
        <li key={market.address} className="border-t border-line pt-2 first:border-0 first:pt-0">
          <div className="text-ink">{market.name}</div>
          <div className="break-all font-mono text-xs">{market.address}</div>
          <div>{market.isActive ? "Active" : "Inactive"}</div>
        </li>
      ))}
    </ul>
  );
}

function AlertRecords({ records }: { records: MarketAlertRecord[] }) {
  return (
    <ul className="space-y-2">
      {records.map((alert) => (
        <li key={alert.address} className="border-t border-line pt-2 first:border-0 first:pt-0">
          <div className="text-ink">{alert.alertType} · {alert.severity}</div>
          <div>Market {alert.marketAddress} · {alert.status}</div>
          <time dateTime={new Date(alert.createdAt * 1000).toISOString()}>
            {new Date(alert.createdAt * 1000).toLocaleString()}
          </time>
        </li>
      ))}
    </ul>
  );
}

function ActivityRecords({ records }: { records: ActivityRecord[] }) {
  const explorerCluster = SOLANA_NETWORK === "mainnet-beta" ? "" : `?cluster=${SOLANA_NETWORK}`;

  return (
    <ul className="space-y-2">
      {records.map((activity) => (
        <li key={activity.signature} className="border-t border-line pt-2 first:border-0 first:pt-0">
          {SOLANA_NETWORK === "localnet" ? (
            <div className="break-all font-mono text-xs">{activity.signature}</div>
          ) : (
            <a
              href={`https://explorer.solana.com/tx/${encodeURIComponent(activity.signature)}${explorerCluster}`}
              target="_blank"
              rel="noreferrer"
              className="break-all font-mono text-xs text-acc underline"
            >
              {activity.signature}
            </a>
          )}
          <div>Slot {activity.slot}</div>
          {activity.blockTime !== null && (
            <time dateTime={new Date(activity.blockTime * 1000).toISOString()}>
              {new Date(activity.blockTime * 1000).toLocaleString()}
            </time>
          )}
        </li>
      ))}
    </ul>
  );
}

function RiskAssessment({ assessment }: { assessment: WalletRiskAssessment }) {
  return (
    <div className="space-y-1">
      <div className="text-ink">Risk score: {assessment.riskScore}</div>
      <div>Classification: {assessment.classification}</div>
      <time dateTime={new Date(assessment.assessedAt * 1000).toISOString()}>
        Assessed {new Date(assessment.assessedAt * 1000).toLocaleString()}
      </time>
      <div className="break-all">Evidence hash: {assessment.evidenceHash}</div>
    </div>
  );
}

function Overview() {
  const { publicKey } = useWallet();
  const markets = useMarkets();
  const risk = useWalletRisk(publicKey?.toBase58() ?? null);
  const alerts = useMarketAlerts();
  const activity = useActivity();

  return (
    <div className="space-y-3">
      <div className="border border-line bg-panel p-4">
        <div className="flex items-center gap-2 text-sm text-mute">
          <ShieldCheck size={16} className="text-acc" />
          CredLayer · {SOLANA_NETWORK === "mainnet-beta" ? "Mainnet" : SOLANA_NETWORK}
        </div>
        <p className="mt-2 text-sm">Contract integration pending.</p>
        <p className="mt-1 text-xs text-mute">
          Market, risk, alert, and activity data will appear only after verified integrations are connected.
        </p>
      </div>
      <ResourcePanel
        title="Market Monitor"
        state={markets}
        initialMessage="Market data has not been requested."
        emptyMessage="No market data available."
        renderData={(records) => <MarketRecords records={records} />}
      />
      <ResourcePanel
        title="Wallet Intelligence"
        state={risk}
        initialMessage="Connect a Solana wallet to get started."
        emptyMessage="No wallet assessment available."
        renderData={(assessment) => assessment
          ? <RiskAssessment assessment={assessment} />
          : "No wallet assessment available."}
      />
      <ResourcePanel
        title="Alerts"
        state={alerts}
        initialMessage="Alert data has not been requested."
        emptyMessage="No alerts have been recorded."
        renderData={(records) => <AlertRecords records={records} />}
      />
      <ResourcePanel
        title="Activity"
        state={activity}
        initialMessage="Activity data has not been requested."
        emptyMessage="No on-chain activity is available."
        renderData={(records) => <ActivityRecords records={records} />}
      />
    </div>
  );
}

function Markets() {
  const markets = useMarkets();
  return (
    <ResourcePanel
      title="Market Monitor"
      state={markets}
      initialMessage="Market data has not been requested."
      emptyMessage="No market data available."
      renderData={(records) => <MarketRecords records={records} />}
    />
  );
}

function Wallets() {
  const { connected, connecting, disconnect, disconnecting, publicKey, wallets } = useWallet();
  const risk = useWalletRisk(publicKey?.toBase58() ?? null);
  const availableWallets = wallets.filter(
    ({ readyState }) => readyState !== WalletReadyState.NotDetected,
  );

  const disconnectWallet = async () => {
    try {
      await disconnect();
    } catch (error) {
      toast.error(getWalletErrorMessage(error));
    }
  };

  return (
    <div className="space-y-3">
      <section className="border border-line bg-panel p-4">
        <h2 className="text-sm font-medium">Wallet connection</h2>
        {connected && publicKey ? (
          <>
            <div className="mt-2 text-xs text-mute">Connected address</div>
            <div className="mt-1 break-all font-mono text-sm">{publicKey.toBase58()}</div>
            <button
              type="button"
              onClick={disconnectWallet}
              disabled={disconnecting}
              className="mt-3 h-9 border border-line px-3 text-sm hover:bg-line disabled:opacity-50"
            >
              {disconnecting ? "Disconnecting…" : "Disconnect wallet"}
            </button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-mute">Connect a Solana wallet to get started.</p>
            {availableWallets.length === 0 && (
              <p className="mt-2 text-xs text-mute">
                No compatible wallet is currently detected. Install a supported wallet or use a Wallet Standard-compatible wallet.
              </p>
            )}
            {connecting && <p className="mt-2 text-xs text-mute">Waiting for wallet approval…</p>}
          </>
        )}
      </section>
      <ResourcePanel
        title="Wallet assessment"
        state={risk}
        initialMessage="No wallet assessment available."
        emptyMessage="No wallet assessment available."
        renderData={(assessment) => assessment
          ? <RiskAssessment assessment={assessment} />
          : "No wallet assessment available."}
      />
    </div>
  );
}

function Alerts() {
  const alerts = useMarketAlerts();
  return (
    <ResourcePanel
      title="Market integrity alerts"
      state={alerts}
      initialMessage="Alert data has not been requested."
      emptyMessage="No verified market integrity alerts are currently available."
      renderData={(records) => <AlertRecords records={records} />}
    />
  );
}

function ActivityLog() {
  const activity = useActivity();
  return (
    <ResourcePanel
      title="On-chain activity"
      state={activity}
      initialMessage="Activity data has not been requested."
      emptyMessage="On-chain activity will appear here after contract integration."
      renderData={(records) => <ActivityRecords records={records} />}
    />
  );
}

export function AppShell() {
  const [tab, setTab] = useState<Tab>("Overview");

  return (
    <div className="min-h-screen pb-16 md:pb-0 md:pl-52">
      <aside className="fixed inset-y-0 left-0 hidden w-52 flex-col gap-1 border-r border-line bg-panel p-3 md:flex">
        <div className="flex items-center gap-2 px-2 py-3 font-semibold">
          <ShieldCheck size={18} className="text-acc" />
          CredLayer
        </div>
        {TABS.map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            aria-current={tab === name ? "page" : undefined}
            className={`flex h-10 items-center gap-2 px-2 text-left text-sm ${
              tab === name ? "bg-line text-ink" : "text-mute hover:text-ink"
            }`}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-bg/95 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-semibold md:hidden">CredLayer</span>
          <span className="border border-line px-2 py-1 text-xs text-mute" aria-label="Solana network">
            {SOLANA_NETWORK === "mainnet-beta" ? "Mainnet" : SOLANA_NETWORK}
          </span>
        </div>
        <WalletButton />
      </header>
      <main className="max-w-5xl space-y-3 p-3 md:p-6">
        {tab === "Overview" && <Overview />}
        {tab === "Markets" && <Markets />}
        {tab === "Wallets" && <Wallets />}
        {tab === "Alerts" && <Alerts />}
        {tab === "Activity" && <ActivityLog />}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-panel md:hidden">
        {TABS.map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            aria-current={tab === name ? "page" : undefined}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
              tab === name ? "text-acc" : "text-mute"
            }`}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}
