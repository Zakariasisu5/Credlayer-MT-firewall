"use client";

import { PublicKey } from "@solana/web3.js";
import { useWallet } from "@solana/wallet-adapter-react";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useProgramStatus } from "@/lib/hooks/use-program-status";
import { useMarkets } from "@/lib/hooks/use-markets";
import { useReporterRecord } from "@/lib/hooks/use-reporter-record";
import type { ResourceState } from "@/lib/services/types";
import { generateWalletAssessmentReport } from "@/lib/services/wallet-assessment-report-service";
import type { WalletAssessmentReport } from "@/lib/risk/wallet-risk";
import {
  addReporter,
  initializePlatform,
  registerMarket,
  submitMarketAlert,
  submitWalletAssessment,
  updateMarketAlertStatus,
} from "@/lib/services/write-service";
import type { MarketAlertRecord, MarketRecord } from "@/lib/solana/types";
import type { ProgramStatusRecord } from "@/lib/services/program-service";

function useWriteState() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(operation: () => Promise<{ signature: string }>) {
    setPending(true);
    setMessage(null);
    try {
      const { signature } = await operation();
      setMessage(`Confirmed on-chain: ${signature}`);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The transaction failed.");
      return false;
    } finally {
      setPending(false);
    }
  }

  return { pending, message, run };
}

function WriteResult({ message }: { message: string | null }) {
  return message ? (
    <p role="status" className="mt-2 break-all text-xs text-mute">{message}</p>
  ) : null;
}

function ActionShell({
  title,
  children,
  collapsible = false,
}: {
  title: string;
  children: ReactNode;
  collapsible?: boolean;
}) {
  if (collapsible) {
    return (
      <details className="group rounded-xl border border-line bg-panel shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-medium text-ink">
          {title}
          <ChevronDown size={16} className="shrink-0 text-mute transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-line p-4">{children}</div>
      </details>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-panel p-4 shadow-sm">
      <h3 className="text-sm font-medium text-ink">{title}</h3>
      {children}
    </section>
  );
}

function programStatusData(state: ReturnType<typeof useProgramStatus>["state"]): ProgramStatusRecord | null {
  return state.status === "success" ? state.data : null;
}

export function InitializePlatformAction({ onComplete }: { onComplete: () => void }) {
  const { publicKey, sendTransaction } = useWallet();
  const programStatus = useProgramStatus();
  const status = programStatusData(programStatus.state);
  const write = useWriteState();
  const [authority, setAuthority] = useState("");

  if (!status || status.platformConfiguration) return null;

  const isUpgradeAuthority = Boolean(
    publicKey &&
    status.upgradeAuthority &&
    publicKey.toBase58() === status.upgradeAuthority,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!publicKey) return;
    const confirmed = await write.run(() =>
      initializePlatform(publicKey, new PublicKey(authority), sendTransaction),
    );
    if (confirmed) {
      programStatus.refresh();
      onComplete();
    }
  }

  return (
    <ActionShell title="Initialize CredLayer platform">
      <p className="mt-2 text-xs text-mute">
        One-time initialization. Only the deployed program upgrade authority can become admin. The selected authority will be allowed to submit wallet assessments.
      </p>
      <p className="mt-1 break-all text-xs text-mute">
        On-chain upgrade authority: {status.upgradeAuthority ?? "None (initialization is unavailable)"}
      </p>
      {isUpgradeAuthority ? (
        <form className="mt-3 space-y-2" onSubmit={handleSubmit}>
          <label className="block text-xs text-mute">
            Reporting authority public key
            <input
              required
              value={authority}
              onChange={(event) => setAuthority(event.target.value)}
              className="mt-1 h-9 w-full border border-line bg-bg px-2 font-mono text-sm text-ink"
              placeholder="Public key for the authorized assessment signer"
            />
          </label>
          <button type="submit" disabled={write.pending} className="h-9 border border-line px-3 text-sm disabled:opacity-50">
            {write.pending ? "Waiting for wallet approval…" : "Review initialization transaction"}
          </button>
        </form>
      ) : (
        <p className="mt-2 text-xs text-mute">
          Connect the verified upgrade-authority wallet to initialize. This action never runs automatically.
        </p>
      )}
      <WriteResult message={write.message} />
    </ActionShell>
  );
}

export function RegisterMarketAction({ onComplete }: { onComplete: () => void }) {
  const { publicKey, sendTransaction } = useWallet();
  const programStatus = useProgramStatus();
  const status = programStatusData(programStatus.state);
  const markets = useMarkets();
  const write = useWriteState();
  const [marketIdentifier, setMarketIdentifier] = useState("");
  const [marketName, setMarketName] = useState("");
  const [maximumRiskScore, setMaximumRiskScore] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!publicKey) return;
    const confirmed = await write.run(() => registerMarket(
      publicKey,
      {
        marketIdentifier,
        marketName,
        maximumRiskScore: maximumRiskScore === "" ? null : Number(maximumRiskScore),
      },
      sendTransaction,
    ));
    if (confirmed) {
      markets.refresh();
      programStatus.refresh();
      onComplete();
    }
  }

  if (!status) {
    return (
      <ActionShell title="Register a market">
        <p className="mt-2 text-xs text-mute">
          {programStatus.state.status === "error"
            ? programStatus.state.message
            : "Checking on-chain platform configuration."}
        </p>
      </ActionShell>
    );
  }

  if (!status.platformConfiguration) {
    return (
      <ActionShell title="Register a market">
        <p className="mt-2 text-xs text-mute">Platform initialization is required before market registration.</p>
      </ActionShell>
    );
  }

  if (status.platformConfiguration.paused) {
    return (
      <ActionShell title="Register a market">
        <p className="mt-2 text-xs text-mute">The CredLayer program is paused; market registration is unavailable.</p>
      </ActionShell>
    );
  }

  return (
    <ActionShell title="Register a market" collapsible>
      <p className="mt-2 text-xs text-mute">
        The program stores SHA-256 hashes of the identifier and name, not the original text. The connected operator pays the transaction fee.
      </p>
      <form className="mt-3 space-y-2" onSubmit={handleSubmit}>
        <label className="block text-xs text-mute">
          Market identifier
          <input required value={marketIdentifier} onChange={(event) => setMarketIdentifier(event.target.value)} className="mt-1 h-9 w-full border border-line bg-bg px-2 text-sm text-ink" />
        </label>
        <label className="block text-xs text-mute">
          Market name (hashed before submission)
          <input required value={marketName} onChange={(event) => setMarketName(event.target.value)} className="mt-1 h-9 w-full border border-line bg-bg px-2 text-sm text-ink" />
        </label>
        <label className="block text-xs text-mute">
          Maximum risk score (blank uses on-chain default 30)
          <input type="number" min="0" max="100" step="1" value={maximumRiskScore} onChange={(event) => setMaximumRiskScore(event.target.value)} className="mt-1 h-9 w-full border border-line bg-bg px-2 text-sm text-ink" />
        </label>
        <button type="submit" disabled={!publicKey || status.platformConfiguration.paused || write.pending} className="h-9 border border-line px-3 text-sm disabled:opacity-50">
          {write.pending ? "Waiting for wallet approval…" : "Review registration transaction"}
        </button>
      </form>
      {!publicKey && <p className="mt-2 text-xs text-mute">Connect the wallet that will be the market operator.</p>}
      {status.platformConfiguration.paused && <p className="mt-2 text-xs text-mute">The program is paused; market writes are unavailable.</p>}
      <WriteResult message={write.message} />
    </ActionShell>
  );
}

export function WalletAssessmentAction({
  targetAddress,
  onComplete,
}: {
  targetAddress: string | null;
  onComplete: () => void;
}) {
  const { publicKey, sendTransaction } = useWallet();
  const programStatus = useProgramStatus();
  const status = programStatusData(programStatus.state);
  const write = useWriteState();
  const [walletAddress, setWalletAddress] = useState(targetAddress ?? "");
  const [report, setReport] = useState<WalletAssessmentReport | null>(null);
  const [reportState, setReportState] = useState<
    { status: "idle" } | { status: "loading" } | { status: "error"; message: string }
  >({ status: "idle" });
  const [expiryDays, setExpiryDays] = useState("30");
  const generationRequest = useRef(0);

  useEffect(() => {
    generationRequest.current += 1;
    setWalletAddress(targetAddress ?? "");
    setReport(null);
    setReportState({ status: "idle" });
  }, [targetAddress]);

  async function generateReport() {
    const requestedAddress = walletAddress.trim();
    const requestId = generationRequest.current + 1;
    generationRequest.current = requestId;
    setReport(null);
    setReportState({ status: "loading" });
    try {
      const generated = await generateWalletAssessmentReport(requestedAddress);
      if (requestId !== generationRequest.current) return;
      setReport(generated);
      setReportState({ status: "idle" });
    } catch (error) {
      if (requestId !== generationRequest.current) return;
      setReportState({
        status: "error",
        message: error instanceof Error ? error.message : "The RPC assessment report could not be generated.",
      });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !publicKey ||
      !report ||
      report.wallet_address !== walletAddress.trim() ||
      report.assessment.status !== "ASSESSED" ||
      report.assessment.risk_score === null
    ) return;
    const riskScore = report.assessment.risk_score;
    const expiresAt = Math.floor(Date.now() / 1000) + Number(expiryDays) * 86_400;
    const confirmed = await write.run(() => submitWalletAssessment(
      publicKey,
      {
        walletAddress: report.wallet_address,
        riskScore,
        evidenceHash: report.evidence_hash,
        expiresAt,
      },
      sendTransaction,
    ));
    if (confirmed) {
      programStatus.refresh();
      onComplete();
    }
  }

  function downloadReport() {
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `credlayer-wallet-assessment-${report.wallet_address}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const isAuthority = Boolean(
    publicKey &&
    status?.platformConfiguration?.authority === publicKey.toBase58(),
  );
  const platformWriteStatus = !status
    ? programStatus.state.status === "error"
      ? programStatus.state.message
      : "Checking on-chain platform configuration."
    : !status.platformConfiguration
      ? "Platform initialization is pending. The reporting authority must be configured by the upgrade authority before assessments can be recorded."
      : status.platformConfiguration.paused
        ? "The CredLayer program is paused; assessment writes are unavailable."
        : !isAuthority
          ? "Connect the configured reporting authority wallet to record assessments."
          : null;

  return (
    <ActionShell title="Record an externally verified wallet assessment">
      <p className="mt-2 text-xs text-mute">
        Generate a report from this network&apos;s confirmed Solana RPC history. The deterministic rules engine only scores when the required 24-hour windows and transaction evidence are complete.
      </p>
      <div className="mt-3 space-y-2">
        <label className="block text-xs text-mute">
          Wallet being assessed
          <input
            required
            value={walletAddress}
            onChange={(event) => {
              generationRequest.current += 1;
              setWalletAddress(event.target.value);
              setReport(null);
              setReportState({ status: "idle" });
            }}
            disabled={reportState.status === "loading" || write.pending}
            className="mt-1 h-10 w-full border border-line bg-bg px-3 font-mono text-sm text-ink"
            placeholder="Solana wallet address"
          />
        </label>
        <button
          type="button"
          onClick={generateReport}
          disabled={!walletAddress.trim() || reportState.status === "loading" || write.pending}
          className="h-10 border border-acc px-4 text-sm text-ink hover:bg-acc/10 disabled:opacity-50"
        >
          {reportState.status === "loading" ? "Reading RPC transactions…" : "Generate assessment report"}
        </button>
      </div>
      {reportState.status === "error" && (
        <p role="alert" className="mt-3 border border-red-900/60 bg-red-950/20 p-3 text-sm text-red-200">
          {reportState.message}
        </p>
      )}
      {report && (
        <section className="mt-4 space-y-3 border border-line bg-bg/60 p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Assessment report · {report.assessment.engine_version}</div>
              <div className="mt-1 text-xs text-mute">
                {report.network} · Retrieved {new Date(report.source.retrieved_at).toLocaleString()}
              </div>
            </div>
            <span className={`border px-2 py-1 text-xs ${
              report.assessment.status === "ASSESSED"
                ? "border-acc/50 text-acc"
                : "border-amber-700/60 text-amber-200"
            }`}>
              {report.assessment.status === "ASSESSED" ? report.assessment.classification : "INSUFFICIENT EVIDENCE"}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="border border-line p-2">
              <div className="text-xs text-mute">RPC transactions</div>
              <div className="mt-1 text-sm text-ink">
                {report.coverage.transactions_retrieved} / {report.coverage.transactions_requested}
              </div>
            </div>
            <div className="border border-line p-2">
              <div className="text-xs text-mute">Verified risk score</div>
              <div className="mt-1 text-sm text-ink">
                {report.assessment.risk_score === null ? "Not calculated" : `${report.assessment.risk_score} / 100`}
              </div>
            </div>
            <div className="border border-line p-2">
              <div className="text-xs text-mute">Observation windows</div>
              <div className="mt-1 text-sm text-ink">
                Current: {report.coverage.current_window_complete ? "complete" : "incomplete"} · Baseline: {report.coverage.baseline_window_complete ? "complete" : "incomplete"}
              </div>
            </div>
          </div>
          {report.assessment.status === "INSUFFICIENT_EVIDENCE" ? (
            <div className="border border-amber-800/50 bg-amber-950/20 p-3">
              <div className="text-sm font-medium text-amber-100">No score was assigned</div>
              <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-amber-100/80">
                {report.assessment.insufficient_reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
            </div>
          ) : (
            <ul className="space-y-2">
              {report.assessment.rules.map((item) => (
                <li key={item.rule_id} className="border-t border-line pt-2 first:border-0 first:pt-0">
                  <div className="flex flex-wrap justify-between gap-2 text-xs">
                    <span className="text-ink">{item.rule_id.replaceAll("_", " ")}</span>
                    <span className={item.status === "triggered" ? "text-amber-200" : "text-mute"}>
                      {item.status === "triggered" ? `Triggered · +${item.weight}` : "Not triggered"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-mute">{item.explanation}</p>
                  {item.limitation && <p className="mt-1 text-xs text-mute">{item.limitation}</p>}
                  {item.supporting_signatures.length > 0 && (
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer text-acc">
                        Supporting transactions ({item.supporting_signatures.length})
                      </summary>
                      <ul className="mt-1 space-y-1">
                        {item.supporting_signatures.map((signature) => (
                          <li key={signature} className="break-all font-mono">
                            {report.network === "localnet" ? signature : (
                              <a
                                href={`https://explorer.solana.com/tx/${encodeURIComponent(signature)}${report.network === "mainnet-beta" ? "" : `?cluster=${report.network}`}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-acc underline"
                              >
                                {signature}
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div>
            <div className="text-xs text-mute">Report SHA-256 evidence hash</div>
            <div className="mt-1 break-all font-mono text-xs text-ink">{report.evidence_hash}</div>
          </div>
          <p className="text-xs text-mute">{report.assessment.caveat}</p>
          <button type="button" onClick={downloadReport} className="h-9 border border-line px-3 text-sm text-ink hover:bg-line">
            Download assessment JSON
          </button>
        </section>
      )}
      {report?.assessment.status === "ASSESSED" && report.assessment.risk_score !== null && (
        <form className="mt-4 space-y-2 border-t border-line pt-4" onSubmit={handleSubmit}>
          <p className="text-xs text-mute">
            The score and hash above are fixed to this generated report. The configured reporting authority must sign the on-chain attestation.
          </p>
          {status?.platformConfiguration && !status.platformConfiguration.paused && (
            <label className="block text-xs text-mute">
              Validity period in days (maximum {Math.floor(status.platformConfiguration.maxAttestationTtlSeconds / 86_400)})
              <input required type="number" min="1" max={Math.floor(status.platformConfiguration.maxAttestationTtlSeconds / 86_400)} step="1" value={expiryDays} onChange={(event) => setExpiryDays(event.target.value)} className="mt-1 h-10 w-full border border-line bg-bg px-3 text-sm text-ink" />
            </label>
          )}
          <button
            type="submit"
            disabled={!isAuthority || write.pending || report.wallet_address !== walletAddress.trim()}
            className="h-10 border border-acc px-4 text-sm text-ink hover:bg-acc/10 disabled:opacity-50"
          >
            {write.pending ? "Waiting for wallet approval…" : "Review on-chain attestation"}
          </button>
          {platformWriteStatus && <p className="text-xs text-mute">{platformWriteStatus}</p>}
        </form>
      )}
      <WriteResult message={write.message} />
    </ActionShell>
  );
}

function RegisterReporterAction({ onComplete }: { onComplete: () => void }) {
  const { publicKey, sendTransaction } = useWallet();
  const programStatus = useProgramStatus();
  const status = programStatusData(programStatus.state);
  const write = useWriteState();
  const [reporterAddress, setReporterAddress] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!publicKey) return;
    const confirmed = await write.run(() =>
      addReporter(publicKey, new PublicKey(reporterAddress), sendTransaction),
    );
    if (confirmed) {
      programStatus.refresh();
      onComplete();
    }
  }

  if (!status?.platformConfiguration) return null;
  const isAdmin = publicKey?.toBase58() === status.platformConfiguration.admin;
  if (!isAdmin) return null;

  return (
    <ActionShell title="Authorize a market reporter">
      <form className="mt-3 space-y-2" onSubmit={handleSubmit}>
        <label className="block text-xs text-mute">
          Reporter wallet public key
          <input required value={reporterAddress} onChange={(event) => setReporterAddress(event.target.value)} className="mt-1 h-9 w-full border border-line bg-bg px-2 font-mono text-sm text-ink" />
        </label>
        <button type="submit" disabled={write.pending} className="h-9 border border-line px-3 text-sm disabled:opacity-50">
          {write.pending ? "Waiting for wallet approval…" : "Review reporter authorization or reactivation"}
        </button>
      </form>
      <WriteResult message={write.message} />
    </ActionShell>
  );
}

function SubmitAlertAction({
  markets,
  marketState,
  onComplete,
}: {
  markets: MarketRecord[];
  marketState: ResourceState<MarketRecord[]>;
  onComplete: () => void;
}) {
  const { publicKey, sendTransaction } = useWallet();
  const reporterResource = useReporterRecord(publicKey?.toBase58() ?? null);
  const write = useWriteState();
  const [marketId, setMarketId] = useState("");
  const [alertId, setAlertId] = useState("");
  const [severity, setSeverity] = useState("");
  const [alertType, setAlertType] = useState("");
  const [evidenceHash, setEvidenceHash] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!publicKey) return;
    const confirmed = await write.run(() => submitMarketAlert(
      publicKey,
      {
        marketId,
        alertId,
        severity: Number(severity),
        alertType: Number(alertType),
        evidenceHash,
      },
      sendTransaction,
    ));
    if (confirmed) onComplete();
  }

  const reporterState = reporterResource.state;
  const reporter = reporterState.status === "success" ? reporterState.data : null;
  const enabled = Boolean(publicKey && reporter?.active && markets.some((market) => market.marketId === marketId));
  const activeMarkets = markets.filter((market) => market.isActive);

  if (marketState.status === "error" || marketState.status === "unavailable") {
    return (
      <ActionShell title="Submit a verified market alert">
        <p className="mt-2 text-xs text-mute">{marketState.message}</p>
      </ActionShell>
    );
  }
  if (marketState.status === "initial" || marketState.status === "loading") {
    return (
      <ActionShell title="Submit a verified market alert">
        <p className="mt-2 text-xs text-mute">Checking for active registered markets.</p>
      </ActionShell>
    );
  }
  if (activeMarkets.length === 0) {
    return (
      <ActionShell title="Submit a verified market alert">
        <p className="mt-2 text-xs text-mute">
          {marketState.status === "empty" || markets.length === 0
            ? "No registered on-chain markets are available. Register and activate a market before submitting an alert."
            : "No active on-chain markets are available for alert submission."}
        </p>
      </ActionShell>
    );
  }

  return (
    <ActionShell title="Submit a verified market alert">
      <p className="mt-2 text-xs text-mute">
        For authorized reporters. Evidence must come from a verified source; this form does not detect suspicious activity.
      </p>
      {!publicKey ? (
        <p className="mt-3 rounded-lg border border-line bg-bg/50 p-3 text-xs text-mute">
          Connect a wallet to check reporter access and submit an alert.
        </p>
      ) : reporterState.status === "initial" || reporterState.status === "loading" ? (
        <p role="status" className="mt-3 text-xs text-mute">Checking reporter access…</p>
      ) : reporterState.status === "error" || reporterState.status === "unavailable" ? (
        <p role="alert" className="mt-3 text-xs text-amber-200">{reporterState.message}</p>
      ) : !reporter ? (
        <p className="mt-3 rounded-lg border border-line bg-bg/50 p-3 text-xs text-mute">
          This wallet is not an authorized reporter. Ask the platform administrator to grant access.
        </p>
      ) : !reporter.active ? (
        <p className="mt-3 rounded-lg border border-line bg-bg/50 p-3 text-xs text-mute">
          Reporter access for this wallet is inactive.
        </p>
      ) : (
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
        <label className="block text-xs text-mute sm:col-span-2">
          Registered market
          <select required value={marketId} onChange={(event) => setMarketId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink">
            <option value="">Select an on-chain market</option>
            {activeMarkets.map((market) => (
              <option key={market.address} value={market.marketId}>
                {market.address} · {market.marketId}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-mute">
          Alert ID
          <input required inputMode="numeric" pattern="[0-9]+" value={alertId} onChange={(event) => setAlertId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink" />
        </label>
        <label className="block text-xs text-mute">
          Severity (0–4)
          <input required type="number" min="0" max="4" step="1" value={severity} onChange={(event) => setSeverity(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink" />
        </label>
        <label className="block text-xs text-mute">
          Alert type (0–4)
          <input required type="number" min="0" max="4" step="1" value={alertType} onChange={(event) => setAlertType(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink" />
        </label>
        <label className="block text-xs text-mute sm:col-span-2">
          SHA-256 evidence hash (64 hexadecimal characters)
          <input required pattern="(?:0x)?[0-9a-fA-F]{64}" value={evidenceHash} onChange={(event) => setEvidenceHash(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-line bg-bg px-3 font-mono text-sm text-ink" />
        </label>
        <button type="submit" disabled={!enabled || write.pending} className="h-10 rounded-lg border border-acc px-4 text-sm text-ink hover:bg-acc/10 disabled:opacity-50 sm:col-span-2">
          {write.pending ? "Waiting for wallet approval…" : "Review alert transaction"}
        </button>
      </form>
      )}
      <WriteResult message={write.message} />
    </ActionShell>
  );
}

function AlertStatusAction({
  alert,
  market,
  onComplete,
}: {
  alert: MarketAlertRecord;
  market: MarketRecord | undefined;
  onComplete: () => void;
}) {
  const { publicKey, sendTransaction } = useWallet();
  const programStatus = useProgramStatus();
  const status = programStatusData(programStatus.state);
  const write = useWriteState();
  const signer = publicKey;
  const selectedMarket = market;
  if (alert.status !== 0 && alert.status !== 1) return null;
  if (!selectedMarket || !signer || !status?.platformConfiguration) return null;
  if (
    signer.toBase58() !== selectedMarket.operator &&
    signer.toBase58() !== status.platformConfiguration.admin
  ) return null;

  async function update(newStatus: number) {
    if (!signer || !selectedMarket) return;
    const confirmed = await write.run(() => updateMarketAlertStatus(
      signer,
      { marketId: selectedMarket.marketId, alertId: alert.alertId, newStatus },
      sendTransaction,
    ));
    if (confirmed) onComplete();
  }

  return (
    <ActionShell title={`Update alert ${alert.alertId}`}>
    <div className="flex flex-wrap gap-2">
      {alert.status === 0 && (
        <button type="button" disabled={write.pending} onClick={() => update(1)} className="h-8 border border-line px-2 text-xs disabled:opacity-50">
          Mark under review
        </button>
      )}
      {(alert.status === 0 || alert.status === 1) && (
        <button type="button" disabled={write.pending} onClick={() => update(2)} className="h-8 border border-line px-2 text-xs disabled:opacity-50">
          Resolve alert
        </button>
      )}
      <WriteResult message={write.message} />
    </div>
    </ActionShell>
  );
}

export function MarketWriteActions({ onComplete }: { onComplete: () => void }) {
  return (
    <>
      <InitializePlatformAction onComplete={onComplete} />
      <RegisterMarketAction onComplete={onComplete} />
    </>
  );
}

export function WalletWriteActions({
  targetAddress,
  onComplete,
}: {
  targetAddress: string | null;
  onComplete: () => void;
}) {
  return <WalletAssessmentAction targetAddress={targetAddress} onComplete={onComplete} />;
}

export function AlertWriteActions({
  alerts,
  onComplete,
}: {
  alerts: MarketAlertRecord[];
  onComplete: () => void;
}) {
  const marketResource = useMarkets();
  const markets = marketResource.state.status === "success"
    ? marketResource.state.data
    : [];
  const programStatus = useProgramStatus();
  const status = programStatusData(programStatus.state);

  return (
    <details className="group rounded-xl border border-line bg-panel shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-medium text-ink">
        Alert actions
        <ChevronDown size={16} className="shrink-0 text-mute transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-line p-4">
      <RegisterReporterAction onComplete={onComplete} />
      {!status && (
        <ActionShell title="Market alert submission unavailable">
          <p className="mt-2 text-xs text-mute">
            {programStatus.state.status === "error"
              ? programStatus.state.message
              : "Checking on-chain platform configuration."}
          </p>
        </ActionShell>
      )}
      {status?.platformConfiguration?.paused && (
        <ActionShell title="Market alert submission unavailable">
          <p className="mt-2 text-xs text-mute">The CredLayer program is paused; alert writes are unavailable.</p>
        </ActionShell>
      )}
      {status?.platformConfiguration && !status.platformConfiguration.paused && (
        <SubmitAlertAction
          markets={markets}
          marketState={marketResource.state}
          onComplete={onComplete}
        />
      )}
      {alerts.map((alert) => (
        <AlertStatusAction
          key={alert.address}
          alert={alert}
          market={markets.find((market) => market.address === alert.marketAddress)}
          onComplete={onComplete}
        />
      ))}
      </div>
    </details>
  );
}
