"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import bs58 from "bs58";
import { Activity, Bell, Search, ShieldCheck, Store, X, Zap, LayoutDashboard } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ALERTS, EVENTS, MARKETS, TREND, WALLETS, band, demoAnalysis, simulatedAlert, type Alert, type Evt, type Market, type Sev, type Status } from "@/lib/demo";

const WalletButton = dynamic(() => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton), { ssr: false });
const TABS = [["Overview", LayoutDashboard], ["Markets", Store], ["Wallets", Search], ["Alerts", Bell], ["Activity", Activity]] as const;
type Tab = (typeof TABS)[number][0];
const sevColor: Record<Sev, string> = { High: "text-bad border-bad/40", Medium: "text-warn border-warn/40", Low: "text-ok border-ok/40" };
const Badge = ({ sev }: { sev: Sev }) => <span className={`border px-1.5 py-0.5 text-xs ${sevColor[sev]}`}>{sev}</span>;
const Demo = () => <span className="border border-warn/50 text-warn text-[11px] px-1.5 py-0.5">DEMO DATA</span>;
const addrSchema = z.string().trim().refine((v) => { try { return bs58.decode(v).length === 32; } catch { return false; } }, "Not a valid Solana address (expected 32-byte base58).");
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/60" onClick={onClose}>
      <div className="sheet bg-panel border-t md:border-l border-line w-full md:w-[440px] max-h-[88vh] md:max-h-none overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-3"><h2 className="font-semibold">{title}</h2><button aria-label="Close" onClick={onClose} className="p-2 -m-2"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function AppShell() {
  const [tab, setTab] = useState<Tab>("Overview");
  const [alerts, setAlerts] = useState<Alert[]>(ALERTS);
  const [events, setEvents] = useState<Evt[]>(EVENTS);
  const [elevated, setElevated] = useState(true);
  const log = (type: string, detail: string) => setEvents((e) => [{ at: new Date().toLocaleString(), type, detail }, ...e]);
  const open = alerts.filter((a) => a.status !== "Resolved");
  const crit = open.filter((a) => a.sev === "High").length;
  const status = crit >= 3 ? "Critical Risk" : elevated || crit > 0 ? "Elevated Risk" : "Normal";
  const statusCls = status === "Critical Risk" ? "text-bad" : status === "Elevated Risk" ? "text-warn" : "text-ok";

  const simulate = () => {
    const a = simulatedAlert(alerts.filter((x) => x.id.startsWith("SIM")).length + 1);
    setAlerts((p) => [a, ...p]); setElevated(true);
    log("Market alert", `${a.id} raised on ${a.market} (SIMULATED)`); toast.warning("Simulated alert created (not real blockchain data)");
    setTab("Alerts");
  };
  const setStatus = (id: string, s: Status) => { setAlerts((p) => p.map((a) => (a.id === id ? { ...a, status: s } : a))); log("Alert review", `${id} marked ${s} (local only)`); toast.success(`${id}: ${s}`); };

  return (
    <div className="min-h-screen md:pl-52 pb-16 md:pb-0">
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-52 flex-col border-r border-line bg-panel p-3 gap-1">
        <div className="flex items-center gap-2 px-2 py-3 font-semibold"><ShieldCheck size={18} className="text-acc" />CredLayer</div>
        {TABS.map(([n, I]) => <button key={n} onClick={() => setTab(n)} className={`flex items-center gap-2 px-2 h-10 text-sm text-left ${tab === n ? "bg-line text-ink" : "text-mute hover:text-ink"}`}><I size={16} />{n}{n === "Alerts" && open.length > 0 && <span className="ml-auto text-xs text-warn">{open.length}</span>}</button>)}
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-bg/95 px-3 h-14">
        <div className="flex items-center gap-2 min-w-0"><span className="md:hidden font-semibold">CredLayer</span><Demo /></div>
        <div className="flex items-center gap-2"><button onClick={simulate} className="h-9 px-3 text-sm border border-line hover:bg-line flex items-center gap-1"><Zap size={14} />Simulate</button><WalletButton /></div>
      </header>
      <main className="p-3 md:p-6 max-w-5xl">
        {tab === "Overview" && <Overview status={status} cls={statusCls} open={open.length} crit={crit} events={events} />}
        {tab === "Markets" && <Markets log={log} />}
        {tab === "Wallets" && <Wallets log={log} />}
        {tab === "Alerts" && <Alerts alerts={alerts} setStatus={setStatus} />}
        {tab === "Activity" && <ActivityLog events={events} />}
      </main>
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-line bg-panel">
        {TABS.map(([n, I]) => <button key={n} onClick={() => setTab(n)} className={`h-14 flex flex-col items-center justify-center text-[11px] gap-0.5 ${tab === n ? "text-acc" : "text-mute"}`}><I size={18} />{n}</button>)}
      </nav>
    </div>
  );
}

function Overview({ status, cls, open, crit, events }: { status: string; cls: string; open: number; crit: number; events: Evt[] }) {
  const stats = [["Monitored markets", MARKETS.length], ["Wallets analysed", "4,906"], ["Open alerts", open], ["High-severity", crit]];
  return (
    <div className="space-y-4">
      <div className="border border-line bg-panel p-4"><div className="text-sm text-mute">Market integrity</div><div className={`text-2xl font-semibold ${cls}`}>{status}</div><div className="text-xs text-mute mt-1">Demonstration values. Nothing here is read from the blockchain.</div></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">{stats.map(([l, v]) => <div key={l} className="border border-line bg-panel p-3"><div className="text-xs text-mute">{l}</div><div className="text-xl font-semibold">{v}</div></div>)}</div>
      <div className="border border-line bg-panel p-3"><div className="text-sm mb-2">Integrity score, last 24h (demo)</div>
        <div className="h-44"><ResponsiveContainer width="100%" height="100%"><AreaChart data={TREND}><CartesianGrid stroke="#223048" vertical={false} /><XAxis dataKey="t" stroke="#8a99b3" fontSize={11} /><YAxis domain={[50, 100]} stroke="#8a99b3" fontSize={11} width={28} /><Tooltip contentStyle={{ background: "#111a2c", border: "1px solid #223048" }} /><Area dataKey="score" stroke="#5b8def" fill="#5b8def22" /></AreaChart></ResponsiveContainer></div></div>
      <div className="border border-line bg-panel p-3"><div className="text-sm mb-2">Recent activity</div>{events.slice(0, 4).map((e, i) => <div key={i} className="text-sm py-1.5 border-t border-line first:border-0"><span className="text-mute text-xs">{e.at}</span><br />{e.detail}</div>)}</div>
    </div>
  );
}

function Markets({ log }: { log: (t: string, d: string) => void }) {
  const [q, setQ] = useState(""); const [sort, setSort] = useState<"score" | "volume">("score"); const [sel, setSel] = useState<Market | null>(null);
  const list = MARKETS.filter((m) => (m.name + m.id).toLowerCase().includes(q.toLowerCase())).sort((a, b) => (sort === "score" ? a.score - b.score : b.volume - a.volume));
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search markets" className="flex-1 h-10 bg-panel border border-line px-3 text-sm" /><select value={sort} onChange={(e) => setSort(e.target.value as "score" | "volume")} className="h-10 bg-panel border border-line px-2 text-sm"><option value="score">Lowest integrity</option><option value="volume">Highest volume</option></select></div>
      {list.length === 0 && <div className="border border-line p-6 text-center text-sm text-mute">No markets match “{q}”. Clear the search to see all markets.</div>}
      {list.map((m) => (
        <button key={m.id} onClick={() => { setSel(m); log("Risk assessment", `Inspected ${m.id} (demo)`); }} className="w-full text-left border border-line bg-panel p-3 hover:border-acc">
          <div className="flex justify-between gap-2"><div className="font-medium text-sm">{m.name}</div><Badge sev={m.suspicion} /></div>
          <div className="text-xs text-mute mt-1">{m.id} · {m.status} · {m.last}</div>
          <div className="grid grid-cols-3 gap-2 mt-2 text-xs"><div><span className="text-mute">Volume</span><br />${(m.volume / 1e6).toFixed(2)}M</div><div><span className="text-mute">Wallets</span><br />{m.wallets}</div><div><span className="text-mute">Integrity</span><br />{m.score}/100</div></div>
        </button>
      ))}
      {sel && <Drawer title={sel.name} onClose={() => setSel(null)}>
        <div className="text-xs text-mute mb-3">{sel.id} · <Demo /></div>
        <div className="grid grid-cols-2 gap-2 text-sm mb-3"><div className="border border-line p-2">Top-wallet concentration<br /><b>{sel.concentration}%</b></div><div className="border border-line p-2">Integrity score<br /><b>{sel.score}/100</b></div></div>
        <div className="text-sm mb-1">Risk indicators</div>
        {sel.flags.length ? sel.flags.map((f) => <div key={f} className="text-sm py-2 border-t border-line text-warn">{f}</div>) : <div className="text-sm text-ok">No indicators in this demo scenario.</div>}
      </Drawer>}
    </div>
  );
}

function Wallets({ log }: { log: (t: string, d: string) => void }) {
  const [v, setV] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [res, setRes] = useState<ReturnType<typeof demoAnalysis> | null>(null);
  const run = (addr: string) => {
    const p = addrSchema.safeParse(addr);
    if (!p.success) { setErr(p.error.issues[0].message); setRes(null); toast.error("Invalid address"); return; }
    setErr(""); setBusy(true);
    setTimeout(() => { const r = demoAnalysis(p.data); setRes(r); setBusy(false); log("Wallet analysis", `${short(r.addr)} scored ${r.score} (demo)`); }, 600);
  };
  const cls = res ? (res.score >= 60 ? "text-bad" : res.score >= 30 ? "text-warn" : "text-ok") : "";
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><input value={v} onChange={(e) => setV(e.target.value)} placeholder="Solana wallet address" className="flex-1 min-w-0 h-10 bg-panel border border-line px-3 text-sm font-mono" /><button onClick={() => run(v)} className="h-10 px-4 bg-acc text-bg text-sm font-medium">Analyse</button></div>
      {err && <div className="text-sm text-bad">{err}</div>}
      <div className="text-xs text-mute">Try a demo wallet: {WALLETS.slice(0, 3).map((w) => <button key={w} onClick={() => { setV(w); run(w); }} className="underline mr-2">{short(w)}</button>)}</div>
      {busy && <div className="border border-line p-6 text-sm text-mute">Running demo analysis…</div>}
      {!busy && !res && !err && <div className="border border-line p-6 text-sm text-mute text-center">Enter an address or pick a demo wallet to see a risk assessment.</div>}
      {res && !busy && <div className="border border-line bg-panel p-4 space-y-3">
        <div className="flex justify-between items-start"><div><div className="font-mono text-xs break-all">{res.addr}</div><div className="text-xs text-mute">Assessed {res.at} · <Demo /></div></div><div className="text-right"><div className={`text-3xl font-semibold ${cls}`}>{res.score}</div><div className={`text-xs ${cls}`}>{band(res.score)}</div></div></div>
        {res.signals.map((s) => <div key={s.k} className="border-t border-line pt-2 text-sm"><span className="text-mute">{s.k}</span><br />{s.v}</div>)}
        <div className="border-t border-line pt-2 text-sm">{res.related} related wallets flagged for investigation. <span className="text-mute">These are observable funding links only; they do not show the wallets share an owner.</span></div>
        <div className="text-xs text-mute">{res.evidence.join(" ")}</div>
      </div>}
    </div>
  );
}

function Alerts({ alerts, setStatus }: { alerts: Alert[]; setStatus: (id: string, s: Status) => void }) {
  const [sev, setSev] = useState<"All" | Sev>("All"); const [st, setSt] = useState<"All" | Status>("All"); const [sel, setSel] = useState<string | null>(null);
  const list = alerts.filter((a) => (sev === "All" || a.sev === sev) && (st === "All" || a.status === st));
  const cur = alerts.find((a) => a.id === sel);
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><select value={sev} onChange={(e) => setSev(e.target.value as "All" | Sev)} className="h-10 bg-panel border border-line px-2 text-sm flex-1">{["All", "High", "Medium", "Low"].map((o) => <option key={o} value={o}>{o === "All" ? "All severities" : o}</option>)}</select><select value={st} onChange={(e) => setSt(e.target.value as "All" | Status)} className="h-10 bg-panel border border-line px-2 text-sm flex-1">{["All", "New", "Under Review", "Resolved"].map((o) => <option key={o} value={o}>{o === "All" ? "All statuses" : o}</option>)}</select></div>
      {list.length === 0 && <div className="border border-line p-6 text-center text-sm text-mute">No alerts match these filters. Use Simulate in the top bar to generate one.</div>}
      {list.map((a) => <button key={a.id} onClick={() => setSel(a.id)} className="w-full text-left border border-line bg-panel p-3 hover:border-acc"><div className="flex justify-between"><span className="text-sm font-medium">{a.cat}</span><Badge sev={a.sev} /></div><div className="text-xs text-mute mt-1">{a.id} · {a.market} · {a.at} · {a.status}{a.simulated ? " · SIMULATED" : ""}</div><div className="text-sm mt-1">{a.reason}</div></button>)}
      {cur && <Drawer title={`${cur.id} · ${cur.cat}`} onClose={() => setSel(null)}>
        <div className="text-xs text-warn mb-2">SIMULATED. Not detected from real blockchain activity.</div>
        <p className="text-sm mb-3">{cur.reason}</p>
        <div className="text-sm mb-1">Evidence</div>{cur.evidence.map((e) => <div key={e} className="text-sm py-1.5 border-t border-line">{e}</div>)}
        <div className="text-sm mt-3 mb-1">Wallets</div>{cur.wallets.map((w) => <div key={w} className="font-mono text-xs py-1 break-all">{w}</div>)}
        <div className="text-xs text-mute mt-3">Status: {cur.status}. Changes are local only and are not saved.</div>
        <div className="flex gap-2 mt-3"><button disabled={cur.status === "Under Review"} onClick={() => setStatus(cur.id, "Under Review")} className="h-10 flex-1 border border-line text-sm disabled:opacity-40">Mark under review</button><button disabled={cur.status === "Resolved"} onClick={() => setStatus(cur.id, "Resolved")} className="h-10 flex-1 bg-ok text-bg text-sm font-medium disabled:opacity-40">Mark resolved</button></div>
      </Drawer>}
    </div>
  );
}

function ActivityLog({ events }: { events: Evt[] }) {
  return <div className="border border-line bg-panel">{events.map((e, i) => <div key={i} className="p-3 border-t border-line first:border-0 text-sm"><div className="flex justify-between text-xs text-mute"><span>{e.type}</span><span>{e.at}</span></div>{e.detail}</div>)}</div>;
}
