export type Sev = "High" | "Medium" | "Low";
export type Status = "New" | "Under Review" | "Resolved";
export type Market = { id: string; name: string; status: "Open" | "Closing" | "Settled"; volume: number; wallets: number; concentration: number; suspicion: Sev; score: number; last: string; flags: string[] };
export type Alert = { id: string; cat: string; sev: Sev; market: string; wallets: string[]; reason: string; evidence: string[]; at: string; status: Status; simulated?: boolean };
export type Evt = { at: string; type: string; detail: string };
export const MARKETS: Market[] = [
  { id: "DEMO-MKT-0412", name: "Will SOL close above $250 on Dec 31?", status: "Open", volume: 1840000, wallets: 912, concentration: 61, suspicion: "High", score: 42, last: "2m ago", flags: ["Unusual wallet concentration", "Suspicious funding relationships", "Coordinated trading patterns"] },
  { id: "DEMO-MKT-0388", name: "Governor race: candidate A wins", status: "Closing", volume: 960000, wallets: 1480, concentration: 27, suspicion: "Medium", score: 71, last: "9m ago", flags: ["Sudden activity spikes"] },
  { id: "DEMO-MKT-0301", name: "Protocol upgrade ships by Q1", status: "Open", volume: 310000, wallets: 604, concentration: 18, suspicion: "Low", score: 92, last: "21m ago", flags: [] },
  { id: "DEMO-MKT-0277", name: "ETF approval before March", status: "Open", volume: 2210000, wallets: 2033, concentration: 33, suspicion: "Medium", score: 66, last: "4m ago", flags: ["Unusual participation behaviour"] },
  { id: "DEMO-MKT-0190", name: "Season final: home team wins", status: "Settled", volume: 540000, wallets: 877, concentration: 14, suspicion: "Low", score: 95, last: "3d ago", flags: [] },
];
const W = ["7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU","9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM","4Nd1mYQvDzjE6bP1kYzkXQbX7u9wFhRrXvX2aV3pQy8K","Gq3sZ1mU5vQyN2cHk8Ld7RzXbTf4WpJ9aEoV6YhCnDtB"];
export const WALLETS = W;
const now = () => new Date().toLocaleString();
export const ALERTS: Alert[] = [
  { id: "AL-1042", cat: "Coordinated wallet activity", sev: "High", market: "DEMO-MKT-0412", wallets: [W[0], W[1], W[2]], reason: "Three wallets placed near-identical positions within 40 seconds.", evidence: ["Entry timing within 40s window", "Position sizes within 3% of each other", "Shared funding source (observable relationship, not proof of common ownership)"], at: "Today 09:14", status: "New", simulated: true },
  { id: "AL-1039", cat: "Unusual trading concentration", sev: "Medium", market: "DEMO-MKT-0412", wallets: [W[3]], reason: "One wallet holds 61% of the YES side.", evidence: ["61% of YES-side open interest", "Top-5 wallets hold 84%"], at: "Today 08:02", status: "Under Review", simulated: true },
  { id: "AL-1031", cat: "Sudden trading activity spikes", sev: "Medium", market: "DEMO-MKT-0388", wallets: [W[1]], reason: "Volume rose 9x over the 1h baseline.", evidence: ["9x hourly volume vs 7d baseline", "412 new wallets in 30 minutes"], at: "Yesterday 22:40", status: "New", simulated: true },
  { id: "AL-1012", cat: "Suspicious funding relationships", sev: "Low", market: "DEMO-MKT-0277", wallets: [W[2], W[3]], reason: "Two wallets were funded from the same address.", evidence: ["Common funder observed 6 days ago"], at: "2d ago", status: "Resolved", simulated: true },
];
export const EVENTS: Evt[] = [
  { at: "Today 09:14", type: "Market alert", detail: "AL-1042 raised on DEMO-MKT-0412 (demo)" },
  { at: "Today 08:05", type: "Alert review", detail: "AL-1039 moved to Under Review (demo)" },
  { at: "Yesterday 22:41", type: "Integrity status change", detail: "Overall status Normal → Elevated Risk (demo)" },
  { at: "2d ago", type: "Wallet analysis", detail: "Demo wallet analysed, score 38 (demo)" },
];
export const TREND = [88, 90, 87, 85, 86, 82, 79, 74, 76, 71, 69, 72].map((v, i) => ({ t: `${i * 2}h`, score: v }));
export function band(s: number) { return s >= 60 ? "High Risk" : s >= 30 ? "Medium Risk" : "Low Risk"; }
export function demoAnalysis(addr: string) {
  let h = 0; for (const c of addr) h = (h * 31 + c.charCodeAt(0)) % 101;
  const score = h;
  return {
    addr, score, at: now(),
    signals: [
      { k: "Funding pattern", v: score > 50 ? "Funded by an address that also funded 4 other wallets" : "No shared funders observed" },
      { k: "Activity pattern", v: score > 30 ? "Bursts of trades within seconds of other wallets" : "Steady, human-paced activity" },
      { k: "Participation", v: score > 60 ? "Entered 5 of 6 markets in the first minute" : "Normal entry timing" },
    ],
    related: Math.floor(score / 20),
    evidence: ["DEMO analysis generated locally from the address string.", "No on-chain data was read."],
  };
}
export function simulatedAlert(n: number): Alert {
  return { id: `SIM-${n}`, cat: "Potential market manipulation", sev: "High", market: "DEMO-MKT-0412", wallets: [W[0], W[1]], reason: "SIMULATED: two wallets traded against each other repeatedly at stable prices.", evidence: ["SIMULATED wash-trading pattern", "No real blockchain transactions were analysed"], at: now(), status: "New", simulated: true };
}
