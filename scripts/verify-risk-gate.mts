/**
 * Scenario checks for the Risk Manager gate.
 * Run: npx tsx scripts/verify-risk-gate.mts   (exits non-zero on any failure)
 */
import { DEFAULT_ACCOUNT, evaluateGate, type GatePlan, type GateSignal } from "../src/lib/risk-gate.ts";

const NOW = Date.parse("2026-10-12T14:30:00Z");
const fresh = "2026-10-12 14:15:00";

const longSignal: GateSignal = {
  symbol: "XAUUSD", price: 3610, trend: "bullish", pattern: "Bullish pin bar", side: "long",
  entry: 3610, stop: 3598, target: 3634, atr: 8, asOf: fresh,
};
const aiOk: GatePlan = { verdict: "approved", entry: 3610, stop: 3598, target: 3634 };
const newsOff = { known: true, newsMode: false, trigger: null };

let failed = 0;
function expect(name: string, got: unknown, want: unknown) {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}`);
}
const run = (over: { signal?: Partial<GateSignal>; plan?: GatePlan | null; account?: Partial<typeof DEFAULT_ACCOUNT>; news?: typeof newsOff }) =>
  evaluateGate({
    signal: { ...longSignal, ...over.signal },
    plan: over.plan === undefined ? aiOk : over.plan,
    account: { ...DEFAULT_ACCOUNT, ...over.account },
    news: over.news ?? newsOff,
    now: NOW,
  });
const status = (r: ReturnType<typeof run>, id: string) => r.checks.find((c) => c.id === id)?.status;

expect("clean approved setup is approved", run({}).decision, "approved");
expect("sizing: 1% of 10000 over a 12/3610 stop", Math.round(run({}).sizing!.notional), 30083);
expect("2:1 plan reports rr=2", run({}).sizing!.rewardToRisk, 2);

expect("AI rejected stays rejected", run({ plan: { ...aiOk, verdict: "rejected" } }).decision, "rejected");
expect("AI watchlist stays watchlist", run({ plan: { ...aiOk, verdict: "watchlist" } }).decision, "watchlist");

const sloppy = run({ plan: { ...aiOk, target: 3620 }, signal: { target: 3620 } });
expect("AI 'approved' with 0.83:1 reward is downgraded to rejected", sloppy.decision, "rejected");
expect("...and attributed to Reward-to-risk", sloppy.downgradedBy.includes("Reward-to-risk"), true);

expect("AI levels invented off-engine are rejected", status(run({ plan: { ...aiOk, entry: 3650, stop: 3638, target: 3674 } }), "match"), "fail");
expect("stop on wrong side of a long is rejected", run({ plan: { ...aiOk, stop: 3620 }, signal: { stop: 3620 } }).decision, "rejected");
expect("no setup is rejected", run({ signal: { side: "none", entry: null, stop: null, target: null }, plan: null }).decision, "rejected");

expect("neutral trend downgrades to watchlist", run({ signal: { trend: "neutral" } }).decision, "watchlist");
expect("trend against the trade is rejected", run({ signal: { trend: "bearish" } }).decision, "rejected");

expect("stale bar (3h) is rejected", run({ signal: { asOf: "2026-10-12 11:00:00" } }).decision, "rejected");
expect("slightly late bar (60m) is watchlist", run({ signal: { asOf: "2026-10-12 13:30:00" } }).decision, "watchlist");

expect("1.5% risk warns", status(run({ account: { riskPct: 1.5 } }), "risk"), "warn");
expect("3% risk is rejected", run({ account: { riskPct: 3 } }).decision, "rejected");
expect("open risk 2.5% + 1% breaches 3% ceiling", run({ account: { openRiskPct: 2.5 } }).decision, "rejected");
expect("drawdown at limit is rejected", run({ account: { drawdownPct: 10 } }).decision, "rejected");
expect("drawdown at half the limit warns", status(run({ account: { drawdownPct: 6 } }), "drawdown"), "warn");
expect("locked daily guard is rejected", run({ account: { guardLocked: true, guardReason: "Daily loss limit reached" } }).decision, "rejected");
expect("risk above remaining daily allowance is rejected", run({ account: { maxDailyLoss: 150, lossToday: 100 } }).decision, "rejected");
expect("risk within remaining allowance passes", status(run({ account: { maxDailyLoss: 300, lossToday: 100 } }), "maxloss"), "pass");

expect("news mode downgrades to watchlist", run({ news: { known: true, newsMode: true, trigger: "FOMC" } }).decision, "watchlist");
expect("unreachable news service does not block", run({ news: { known: false, newsMode: false, trigger: null } }).decision, "approved");

expect("tiny stop (<0.5 ATR) warns", status(run({ plan: { ...aiOk, stop: 3607, target: 3616 }, signal: { stop: 3607, target: 3616 } }), "vol"), "warn");
expect("AI unavailable: gate judges engine alone", run({ plan: null }).aiVerdict, null);
expect("AI unavailable but clean engine signal is approved", run({ plan: null }).decision, "approved");

const short = run({ signal: { side: "short", trend: "bearish", entry: 3610, stop: 3622, target: 3586 }, plan: { verdict: "approved", entry: 3610, stop: 3622, target: 3586 } });
expect("short with coherent levels is approved", short.decision, "approved");

console.log(failed === 0 ? "\nAll scenarios pass." : `\n${failed} scenario(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
