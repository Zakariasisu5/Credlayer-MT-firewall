"use client";

import dynamic from "next/dynamic";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { Activity, Bell, Copy, ExternalLink, LayoutDashboard, RefreshCw, Search, ShieldCheck, Store } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useActivity } from "@/lib/hooks/use-activity";
import { useMarketAlerts } from "@/lib/hooks/use-market-alerts";
import { useMarkets } from "@/lib/hooks/use-markets";
import { useProgramStatus } from "@/lib/hooks/use-program-status";
import { useWalletRisk } from "@/lib/hooks/use-wallet-risk";
import { SOLANA_NETWORK } from "@/lib/solana/constants";
import { getWalletErrorMessage } from "@/lib/solana/wallet";
import {
  AlertWriteActions,
  MarketWriteActions,
  WalletWriteActions,
} from "@/components/WriteActions";
import type { ResourceState } from "@/lib/services/types";
import type {
  ActivityRecord,
  MarketAlertRecord,
  MarketRecord,
  PlatformConfigurationRecord,
  WalletRiskAssessment,
} from "@/lib/solana/types";
import type { ProgramStatusRecord } from "@/lib/services/program-service";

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
    <section className="rounded-xl border border-line bg-panel p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-semibold tracking-wide text-ink">{title}</h2>
      <div
        role={state.status === "error" ? "alert" : state.status === "loading" ? "status" : undefined}
        aria-live={state.status === "loading" ? "polite" : undefined}
        className={`mt-3 text-sm leading-6 ${
          state.status === "error" || state.status === "unavailable"
            ? "text-amber-200"
            : "text-mute"
        }`}
      >
        {content}
      </div>
    </section>
  );
}

function PageHeading({
  title,
  description,
  onRefresh,
  refreshing = false,
}: {
  title: string;
  description: string;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-mute">{description}</p>
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-line bg-panel px-3 text-sm text-ink transition hover:border-acc/50 hover:bg-line disabled:cursor-wait disabled:opacity-60 sm:self-auto"
          aria-label={refreshing ? "Refreshing on-chain data" : "Refresh on-chain data"}
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing…" : "Refresh data"}
        </button>
      )}
    </div>
  );
}

function isBusy(state: { status: string }): boolean {
  return state.status === "initial" || state.status === "loading";
}

function MetricCard({
  href,
  label,
  value,
  detail,
}: {
  href: string;
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <a
      href={href}
      className="block rounded-xl border border-line bg-panel p-4 shadow-sm transition hover:border-acc/50 hover:bg-line/50"
    >
      <div className="text-xs font-medium uppercase tracking-wide text-mute">{label}</div>
      <div className="mt-3 text-2xl font-semibold tabular-nums text-ink">{value}</div>
      <div className="mt-1 text-xs text-mute">{detail}</div>
    </a>
  );
}

function MarketRecords({ records }: { records: MarketRecord[] }) {
  const explorerCluster = SOLANA_NETWORK === "mainnet-beta" ? "" : `?cluster=${SOLANA_NETWORK}`;

  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {records.map((market) => (
        <li key={market.address} className="rounded-lg border border-line bg-bg/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-ink">Market {market.marketId.slice(0, 12)}…</div>
            <span className={`rounded-full border px-2.5 py-1 text-xs ${market.isActive ? "border-ok/40 bg-ok/10 text-ok" : "border-line text-mute"}`}>
              {market.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="mt-3 text-xs text-mute">On-chain account</div>
          {SOLANA_NETWORK === "localnet" ? (
            <div className="mt-1 break-all font-mono text-xs text-ink">{market.address}</div>
          ) : (
            <a
              href={`https://explorer.solana.com/address/${encodeURIComponent(market.address)}${explorerCluster}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex break-all font-mono text-xs text-acc underline decoration-acc/40 underline-offset-2 hover:decoration-acc"
            >
              {market.address}
            </a>
          )}
          <div className="mt-3 grid gap-2 border-t border-line pt-3 text-xs text-mute sm:grid-cols-2">
            <div>Maximum risk score: <span className="text-ink">{market.maximumRiskScore}</span></div>
            <div>Created: <time dateTime={new Date(market.createdAt * 1000).toISOString()} className="text-ink">{new Date(market.createdAt * 1000).toLocaleString()}</time></div>
            <div className="break-all sm:col-span-2">Name hash: <span className="font-mono text-ink">{market.marketNameHash}</span></div>
            <div className="break-all sm:col-span-2">Operator: <span className="font-mono text-ink">{market.operator}</span></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function alertStatusLabel(status: number): string {
  return ["New", "Under review", "Resolved"][status] ?? `Unknown status (${status})`;
}

function AlertRecords({ records }: { records: MarketAlertRecord[] }) {
  const explorerCluster = SOLANA_NETWORK === "mainnet-beta" ? "" : `?cluster=${SOLANA_NETWORK}`;

  return (
    <ul className="space-y-3">
      {records.map((alert) => (
        <li key={alert.address} className="rounded-lg border border-line bg-bg/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-ink">Alert {alert.alertId}</div>
            <span className="rounded-full border border-warn/40 bg-warn/10 px-2.5 py-1 text-xs text-warn">
              {alertStatusLabel(alert.status)}
            </span>
          </div>
          <div className="mt-3 grid gap-2 text-xs text-mute sm:grid-cols-2">
            <div>Severity code: <span className="text-ink">{alert.severity}</span></div>
            <div>Alert type code: <span className="text-ink">{alert.alertType}</span></div>
            <div>Created: <time dateTime={new Date(alert.createdAt * 1000).toISOString()} className="text-ink">{new Date(alert.createdAt * 1000).toLocaleString()}</time></div>
            <div className="break-all">Reporter: <span className="font-mono text-ink">{alert.reporter}</span></div>
            <div className="break-all sm:col-span-2">
              Market account:{" "}
              {SOLANA_NETWORK === "localnet" ? (
                <span className="font-mono text-ink">{alert.marketAddress}</span>
              ) : (
                <a
                  href={`https://explorer.solana.com/address/${encodeURIComponent(alert.marketAddress)}${explorerCluster}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-acc underline underline-offset-2"
                >
                  {alert.marketAddress}
                </a>
              )}
            </div>
            <div className="break-all sm:col-span-2">Evidence hash: <span className="font-mono text-ink">{alert.evidenceHash}</span></div>
          </div>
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
        <li key={activity.signature} className="rounded-lg border border-line bg-bg/50 p-4">
          {SOLANA_NETWORK === "localnet" ? (
            <div className="break-all font-mono text-xs text-ink">{activity.signature}</div>
          ) : (
            <a
              href={`https://explorer.solana.com/tx/${encodeURIComponent(activity.signature)}${explorerCluster}`}
              target="_blank"
              rel="noreferrer"
              className="break-all font-mono text-xs text-acc underline decoration-acc/40 underline-offset-2 hover:decoration-acc"
            >
              {activity.signature}
            </a>
          )}
          <div className="mt-2 text-sm font-medium text-ink">
            {activity.instructionName ?? "Instruction details unavailable"}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
            <span>Slot {activity.slot}</span>
            <span>{activity.failed ? "Failed transaction" : "Successful transaction"}</span>
            <span>{activity.confirmationStatus}</span>
            {activity.blockTime !== null && (
              <time dateTime={new Date(activity.blockTime * 1000).toISOString()}>
                {new Date(activity.blockTime * 1000).toLocaleString()}
              </time>
            )}
          </div>
          {activity.relatedAddress && (
            <div className="mt-2 break-all text-xs text-mute">
              {activity.relatedEntity ?? "Related account"}: {activity.relatedAddress}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function RiskAssessment({ assessment }: { assessment: WalletRiskAssessment }) {
  return (
    <div className="space-y-1">
      <div className="text-ink">Recorded risk score: {assessment.riskScore}</div>
      <div>Classification: {assessment.classification}</div>
      <div>Revocation: {assessment.revoked ? "Revoked" : "Not revoked"}</div>
      <time dateTime={new Date(assessment.assessedAt * 1000).toISOString()}>
        Assessed {new Date(assessment.assessedAt * 1000).toLocaleString()}
      </time>
      <time dateTime={new Date(assessment.expiresAt * 1000).toISOString()}>
        Expires {new Date(assessment.expiresAt * 1000).toLocaleString()}
      </time>
      <div className="break-all">Attestor: {assessment.attestor}</div>
      <div className="break-all">On-chain evidence hash: {assessment.evidenceHash}</div>
    </div>
  );
}

function ProgramStatus({ status }: { status: ProgramStatusRecord }) {
  const configuration: PlatformConfigurationRecord | null = status.platformConfiguration;

  return (
    <div className="space-y-1">
      <div className="text-ink">Executable program found on {SOLANA_NETWORK}.</div>
      <div className="break-all font-mono text-xs">{status.programId}</div>
      <div className="break-all text-xs">Upgrade authority: {status.upgradeAuthority ?? "None (program is immutable)"}</div>
      {configuration ? (
        <>
          <div>Platform initialized: {configuration.initialized ? "Yes" : "No"}</div>
          <div>Paused: {configuration.paused ? "Yes" : "No"}</div>
          <div className="break-all text-xs">Platform authority: {configuration.authority}</div>
          <div className="break-all text-xs">Administrator: {configuration.admin}</div>
        </>
      ) : (
        <div>Platform configuration has not been initialized on-chain.</div>
      )}
    </div>
  );
}

function Overview() {
  const { publicKey } = useWallet();
  const configuredReadOnlyWallet = process.env.NEXT_PUBLIC_CREDLAYER_WALLET_ADDRESS?.trim() || null;
  const walletAddress = publicKey?.toBase58() ?? configuredReadOnlyWallet;
  const marketsResource = useMarkets();
  const riskResource = useWalletRisk(walletAddress);
  const alertsResource = useMarketAlerts();
  const activityResource = useActivity();
  const programStatus = useProgramStatus();
  const markets = marketsResource.state;
  const risk = riskResource.state;
  const alerts = alertsResource.state;
  const activity = activityResource.state;
  const marketsData = markets.status === "success" ? markets.data : markets.status === "empty" ? [] : null;
  const alertsData = alerts.status === "success" ? alerts.data : alerts.status === "empty" ? [] : null;
  const activityData = activity.status === "success" ? activity.data : activity.status === "empty" ? [] : null;
  const refreshing = [markets, risk, alerts, activity, programStatus.state].some(isBusy);
  const assessment = risk.status === "success" ? risk.data : null;
  const assessmentValue = assessment
    ? `${assessment.riskScore}/100`
    : risk.status === "empty" || risk.status === "success"
      ? "No record"
      : risk.status === "error" || risk.status === "unavailable"
        ? "Unavailable"
        : "—";
  const refreshAll = () => {
    marketsResource.refresh();
    riskResource.refresh();
    alertsResource.refresh();
    activityResource.refresh();
    programStatus.refresh();
  };

  return (
    <div className="space-y-5">
      <PageHeading
        title="Overview"
        description="On-chain markets, wallet assessments, alerts, and program activity."
        onRefresh={refreshAll}
        refreshing={refreshing}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          href="#markets"
          label="Registered markets"
          value={marketsData === null ? "—" : marketsData.length}
          detail={marketsData === null ? "Data unavailable" : "View registered markets"}
        />
        <MetricCard
          href="#wallets"
          label="Wallet assessment"
          value={assessmentValue}
          detail={assessment ? `${assessment.classification} · On-chain` : "View wallet intelligence"}
        />
        <MetricCard
          href="#alerts"
          label="Market alerts"
          value={alertsData === null ? "—" : alertsData.length}
          detail={alertsData === null ? "Data unavailable" : "View verified records"}
        />
        <MetricCard
          href="#activity"
          label="Recent instructions"
          value={activityData === null ? "—" : activityData.length}
          detail={activityData === null ? "Data unavailable" : "View program transactions"}
        />
      </div>
      <section className="rounded-xl border border-line bg-panel p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg border border-acc/30 bg-acc/10 text-acc">
            <ShieldCheck size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-ink">CredLayer program</div>
            <div className="mt-1 text-xs text-mute">
              {programStatus.state.status === "success"
                ? programStatus.state.data.platformConfiguration
                  ? !programStatus.state.data.platformConfiguration.initialized
                    ? "Initialization required"
                    : programStatus.state.data.platformConfiguration.paused
                      ? "Platform paused"
                      : "Platform initialized"
                  : "Platform setup required"
                : programStatus.state.status === "error" || programStatus.state.status === "unavailable"
                  ? "Could not verify program status"
                  : "Checking program status"}
            </div>
          </div>
        </div>
        <details className="mt-4 border-t border-line pt-3">
          <summary className="cursor-pointer text-xs font-medium text-mute hover:text-ink">Program details</summary>
          <div className="mt-3 text-xs text-mute">
            {programStatus.state.status === "success"
              ? <ProgramStatus status={programStatus.state.data} />
              : programStatus.state.status === "error" || programStatus.state.status === "unavailable"
                ? programStatus.state.message
                : "Program configuration is loading."}
          </div>
        </details>
      </section>
    </div>
  );
}

function Markets() {
  const marketsResource = useMarkets();
  const refreshing = isBusy(marketsResource.state);
  return (
    <div className="space-y-5">
      <PageHeading
        title="Markets"
        description="Registered markets and their on-chain operator settings."
        onRefresh={marketsResource.refresh}
        refreshing={refreshing}
      />
      <ResourcePanel
        title="Market Monitor"
        state={marketsResource.state}
        initialMessage="Reading CredLayer market accounts."
        emptyMessage="No on-chain markets are registered."
        renderData={(records) => <MarketRecords records={records} />}
      />
      <MarketWriteActions onComplete={marketsResource.refresh} />
    </div>
  );
}

function Wallets() {
  const { connected, connecting, disconnect, disconnecting, publicKey, wallets } = useWallet();
  const configuredReadOnlyWallet = process.env.NEXT_PUBLIC_CREDLAYER_WALLET_ADDRESS?.trim() || null;
  const walletAddress = publicKey?.toBase58() ?? configuredReadOnlyWallet;
  const riskResource = useWalletRisk(walletAddress);
  const programStatus = useProgramStatus();
  const availableWallets = wallets.filter(
    ({ readyState }) => readyState !== WalletReadyState.NotDetected,
  );
  const explorerCluster = SOLANA_NETWORK === "mainnet-beta" ? "" : `?cluster=${SOLANA_NETWORK}`;
  const refreshing = isBusy(riskResource.state) || isBusy(programStatus.state);
  const refreshWallet = () => {
    riskResource.refresh();
    programStatus.refresh();
  };

  const disconnectWallet = async () => {
    try {
      await disconnect();
    } catch (error) {
      toast.error(getWalletErrorMessage(error));
    }
  };

  const copyWalletAddress = async () => {
    if (!walletAddress) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      toast.success("Wallet address copied.");
    } catch (error) {
      console.error("Could not copy wallet address.", error);
      toast.error("Could not copy the wallet address. Select and copy it manually.");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeading
        title="Wallet intelligence"
        description="View recorded attestations or generate a report from confirmed wallet transactions."
        onRefresh={refreshWallet}
        refreshing={refreshing}
      />
      <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg border border-acc/40 bg-acc/10 text-acc">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 className="text-sm font-medium">Wallet connection</h2>
              <p className="mt-1 text-xs text-mute">Transactions require your explicit wallet approval.</p>
            </div>
          </div>
          <span className={`rounded-full border px-2.5 py-1 text-xs ${connected ? "border-ok/40 bg-ok/10 text-ok" : "border-line text-mute"}`}>
            {connected ? "Connected" : "Not connected"}
          </span>
        </div>
        <div className="space-y-4 p-4">
          {connected && publicKey ? (
            <div>
              <div className="break-all font-mono text-sm text-ink">{publicKey.toBase58()}</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyWalletAddress}
                  className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs hover:bg-line"
                >
                  <Copy size={14} /> Copy address
                </button>
                {SOLANA_NETWORK !== "localnet" && (
                  <a
                    href={`https://explorer.solana.com/address/${encodeURIComponent(publicKey.toBase58())}${explorerCluster}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs hover:bg-line"
                  >
                    <ExternalLink size={14} /> View on Explorer
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-mute">Use <span className="text-ink">Select Wallet</span> to connect when you need to sign.</p>
              {configuredReadOnlyWallet && (
                <div className="rounded-lg border border-line bg-bg/50 p-3">
                  <div className="text-xs text-mute">Read-only assessment target</div>
                  <div className="mt-1 break-all font-mono text-sm text-ink">{configuredReadOnlyWallet}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={copyWalletAddress}
                      className="inline-flex h-8 items-center gap-2 rounded-lg border border-line px-2.5 text-xs hover:bg-line"
                    >
                      <Copy size={13} /> Copy
                    </button>
                    {SOLANA_NETWORK !== "localnet" && (
                      <a
                        href={`https://explorer.solana.com/address/${encodeURIComponent(configuredReadOnlyWallet)}${explorerCluster}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-2 rounded-lg border border-line px-2.5 text-xs hover:bg-line"
                      >
                        <ExternalLink size={13} /> Explorer
                      </a>
                    )}
                  </div>
                </div>
              )}
              {availableWallets.length > 0 ? (
                <details className="text-xs text-mute">
                  <summary className="cursor-pointer">Wallets detected ({availableWallets.length})</summary>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {availableWallets.map(({ adapter, readyState }) => (
                      <span key={adapter.name} className="rounded-full border border-line px-2.5 py-1 text-ink">
                        {adapter.name} · {readyState === WalletReadyState.Installed ? "installed" : "available"}
                      </span>
                    ))}
                  </div>
                </details>
              ) : (
                <p className="text-xs text-mute">No compatible wallet detected. Use a Wallet Standard-compatible Solana wallet.</p>
              )}
            </div>
          )}
          {connecting && <p className="text-xs text-mute">Waiting for wallet approval…</p>}
          {disconnecting && <p className="text-xs text-mute">Disconnecting wallet…</p>}
          {connected && (
            <button
              type="button"
              onClick={disconnectWallet}
              disabled={disconnecting}
              className="h-9 rounded-lg border border-line px-3 text-xs hover:bg-line disabled:opacity-50"
            >
              Disconnect wallet
            </button>
          )}
        </div>
      </section>
      <ResourcePanel
        title="Wallet assessment"
        state={riskResource.state}
        initialMessage="Reading this wallet's on-chain attestation."
        emptyMessage="No on-chain risk attestation is recorded for this wallet."
        renderData={(assessment) => assessment
          ? <RiskAssessment assessment={assessment} />
          : "No on-chain risk attestation is recorded for this wallet."}
      />
      <WalletWriteActions
        targetAddress={walletAddress}
        onComplete={riskResource.refresh}
      />
    </div>
  );
}

function Alerts() {
  const alertsResource = useMarketAlerts();
  const records = alertsResource.state.status === "success" ? alertsResource.state.data : [];
  const refreshing = isBusy(alertsResource.state);
  return (
    <div className="space-y-5">
      <PageHeading
        title="Alerts"
        description="Verified alerts recorded by authorized reporters."
        onRefresh={alertsResource.refresh}
        refreshing={refreshing}
      />
      <ResourcePanel
        title="Alert records"
        state={alertsResource.state}
        initialMessage="Reading CredLayer alert accounts."
        emptyMessage="No on-chain market alerts are recorded."
        renderData={(alertRecords) => <AlertRecords records={alertRecords} />}
      />
      <AlertWriteActions alerts={records} onComplete={alertsResource.refresh} />
    </div>
  );
}

function ActivityLog() {
  const activity = useActivity();
  const refreshing = isBusy(activity.state);
  return (
    <div className="space-y-5">
      <PageHeading
        title="Activity"
        description="Confirmed transactions that reference the CredLayer program."
        onRefresh={activity.refresh}
        refreshing={refreshing}
      />
      <ResourcePanel
        title="On-chain activity"
        state={activity.state}
        initialMessage="Reading recent transactions that reference the CredLayer program."
        emptyMessage="No program transaction activity is available."
        renderData={(records) => <ActivityRecords records={records} />}
      />
    </div>
  );
}

function tabFromHash(): Tab {
  const hash = window.location.hash.slice(1).toLowerCase();
  return TABS.find(([name]) => name.toLowerCase() === hash)?.[0] ?? "Overview";
}

export function AppShell() {
  const [tab, setTab] = useState<Tab>("Overview");
  useEffect(() => {
    const syncTab = () => setTab(tabFromHash());
    window.addEventListener("hashchange", syncTab);
    window.addEventListener("popstate", syncTab);
    syncTab();
    return () => {
      window.removeEventListener("hashchange", syncTab);
      window.removeEventListener("popstate", syncTab);
    };
  }, []);

  function navigateTo(nextTab: Tab) {
    setTab(nextTab);
    const hash = `#${nextTab.toLowerCase()}`;
    if (window.location.hash !== hash) {
      window.history.pushState({ tab: nextTab }, "", hash);
    }
  }

  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-panel p-4 md:flex">
        <div className="flex items-center gap-3 border-b border-line px-2 py-4">
          <ShieldCheck size={18} className="text-acc" />
          <div className="font-semibold tracking-tight text-ink">CredLayer</div>
        </div>
        <nav aria-label="Main navigation" className="mt-5 flex flex-col gap-1">
          {TABS.map(([name, Icon]) => (
            <button
              key={name}
              type="button"
              onClick={() => navigateTo(name)}
              aria-current={tab === name ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-lg px-3 text-left text-sm transition ${
                tab === name ? "bg-acc/10 font-medium text-acc" : "text-mute hover:bg-line/70 hover:text-ink"
              }`}
            >
              <Icon size={16} />
              {name}
            </button>
          ))}
        </nav>
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-bg/95 px-4 backdrop-blur sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck size={18} className="text-acc md:hidden" />
          <span className="font-semibold md:hidden">CredLayer</span>
          <span className="rounded-full border border-line px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-mute" aria-label="Solana network">
            {SOLANA_NETWORK === "mainnet-beta" ? "Mainnet" : SOLANA_NETWORK}
          </span>
        </div>
        <WalletButton />
      </header>
      <main className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
        {tab === "Overview" && <Overview />}
        {tab === "Markets" && <Markets />}
        {tab === "Wallets" && <Wallets />}
        {tab === "Alerts" && <Alerts />}
        {tab === "Activity" && <ActivityLog />}
      </main>
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {TABS.map(([name, Icon]) => (
          <button
            key={name}
            type="button"
            onClick={() => navigateTo(name)}
            aria-current={tab === name ? "page" : undefined}
            className={`flex h-14 flex-col items-center justify-center gap-1 text-[10px] transition ${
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
