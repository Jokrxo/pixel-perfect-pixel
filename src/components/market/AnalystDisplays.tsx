import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, Check, Circle, LockKeyhole, ScanLine, ShieldCheck, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { listTrades } from "@/lib/journal";
import { useRiskGuard } from "@/lib/risk-guard";
import type { TradePlan } from "@/lib/analyst.functions";
import { candleFreshness, planGeometry } from "@/lib/trade-display";

export function DecisionTracker({ fetching, available, failed, blocked = false }: { fetching: boolean; available: boolean; failed: boolean; blocked?: boolean }) {
  const steps = [
    { label: "Market scan", icon: ScanLine },
    { label: "Setup review", icon: Activity },
    { label: "Level checks", icon: ShieldCheck },
    { label: "AI verdict", icon: Target },
  ];
  return <section aria-label="Scan to decision" className="my-5 border-y border-border py-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="label-xs">Decision pipeline</h2>
      <span role="status" className="font-mono text-xs text-muted-foreground">{fetching ? "Analysis in progress" : blocked ? "Blocked · stale snapshot" : available ? "Review complete" : failed ? "Unavailable · retry analysis" : "Awaiting market data"}</span>
    </div>
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map(({ label, icon: Icon }, i) => <li key={label} className="flex min-w-0 items-center gap-2 border-l-2 border-border pl-3">
        <Icon className={`size-4 shrink-0 ${available && !fetching ? "text-primary" : "text-muted-foreground"}`} />
        <div className="min-w-0"><p className="font-mono text-xs">{label}</p><p className="mt-1 text-[10px] text-muted-foreground">0{i + 1} / {fetching ? "Processing" : blocked ? (i === 0 ? "Stale data" : "Blocked") : available ? "Completed" : "Pending"}</p></div>
        {available && !fetching && !blocked && <Check className="ml-auto size-3 shrink-0 text-bullish" />}
      </li>)}
    </ol>
  </section>;
}

export const verdictTones = { approved: "text-bullish", watchlist: "text-warning", rejected: "text-bearish" };

export function ValidationRail() {
  return <section aria-label="Signal validation notes" className="console-section mt-5 p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="label-xs">Before treating a signal as a strategy</h2>
      <span className="font-mono text-[10px] uppercase text-warning">No proven returns claimed</span>
    </div>
    <div className="mt-3 grid gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
      <div className="border-t border-border py-3"><p className="font-mono text-xs">01 · Track forward</p><p className="mt-1 text-xs text-muted-foreground">Compare outcomes across more than one market period; a few wins do not establish an edge.</p><Link to="/scorecard" className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline underline-offset-2">Open scorecard</Link></div>
      <div className="border-t border-border py-3"><p className="font-mono text-xs">02 · Include costs</p><p className="mt-1 text-xs text-muted-foreground">Scorecard candle touches are not broker fills and do not include spread, slippage or commissions.</p></div>
      <div className="border-t border-border py-3"><p className="font-mono text-xs">03 · Paper test first</p><p className="mt-1 text-xs text-muted-foreground">Verify your rules with a demo account and realistic fills before considering live use; this app does not place orders.</p></div>
      <div className="border-t border-border py-3"><p className="font-mono text-xs">04 · Keep a hard limit</p><p className="mt-1 text-xs text-muted-foreground">Daily limits here read your journal, not broker positions. They cannot stop a broker order.</p><Link to="/risk" className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline underline-offset-2">Review risk limits</Link></div>
    </div>
    <p className="mt-2 border-t border-border pt-3 text-[10px] text-muted-foreground">The signal badge checks rule alignment; it is not evidence that the setup is profitable. LLM commentary is advisory, and trade levels are taken from the candle signal engine.</p>
  </section>;
}

export function VerdictBoard({ plans, selected, onSelect }: { plans: TradePlan[]; selected: string | null; onSelect: (symbol: string) => void }) {
  return <section aria-label="Verdict board" className="grid gap-3 md:grid-cols-3">
    {(["approved", "watchlist", "rejected"] as const).map(verdict => {
      const items = plans.filter(p => p.verdict === verdict);
      return <div key={verdict} className="min-w-0 border-t-2 border-border py-3">
        <div className="mb-3 flex items-center justify-between"><h2 className={`font-mono text-xs uppercase ${verdictTones[verdict]}`}>{verdict}</h2><span className="num text-sm">{items.length.toString().padStart(2, "0")}</span></div>
        {items.length === 0 ? <p className="text-xs text-muted-foreground">No instruments</p> : <div className="grid gap-2">{items.map(plan => <Button key={plan.symbol} variant={selected === plan.symbol ? "secondary" : "ghost"} onClick={() => onSelect(plan.symbol)} aria-pressed={selected === plan.symbol} className="h-auto min-h-12 w-full justify-between whitespace-normal border border-border px-3 py-2 text-left">
          <span className="min-w-0"><span className="block font-mono text-xs">{plan.symbol}</span><span className="mt-1 block break-words text-[10px] text-muted-foreground">{plan.setup ?? "No confirmed setup"}</span></span><Circle className={`size-3 shrink-0 ${verdictTones[verdict]}`} />
        </Button>)}</div>}
      </div>;
    })}
  </section>;
}

const format = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

export function TradeLevelChart({ plan }: { plan: TradePlan }) {
  const freshness = candleFreshness(plan.marketAsOf);
  if (!freshness.fresh) return <section aria-label="Trade level map" className="flex min-h-64 flex-col items-center justify-center border-y border-border px-4 py-8 text-center">
    <Target className="mb-3 size-6 text-warning" /><h2 className="font-mono text-sm">Stale candle data · map withheld</h2><p className="mt-2 max-w-md text-xs text-muted-foreground">{freshness.reason} Refresh market data; these prices are not current trade levels.</p>
  </section>;
  const g = planGeometry(plan);
  if (!g) return <section aria-label="Trade level map" className="flex min-h-64 flex-col items-center justify-center border-y border-border px-4 py-8 text-center">
    <Target className="mb-3 size-6 text-muted-foreground" /><h2 className="font-mono text-sm">No valid trade levels</h2><p className="mt-2 max-w-md text-xs text-muted-foreground">Entry, stop and target must form a valid long or short plan. No trade map is drawn for this review.</p>
  </section>;
  const low = Math.min(g.stop, g.target), high = Math.max(g.stop, g.target);
  const span = high - low;
  const y = (n: number) => 220 - ((n - low) / span) * 170;
  const entryY = y(g.entry), stopY = y(g.stop), targetY = y(g.target);
  return <section aria-label="Trade level map" className="border-y border-border py-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="label-xs">Trade level map · {g.side}</h2><span className={`num text-xs ${g.rr >= 2 ? "text-bullish" : "text-warning"}`}>{g.rr.toFixed(2)}R</span></div>
    <svg viewBox="0 0 640 280" role="img" aria-label={`${plan.symbol}: entry ${g.entry}, stop loss ${g.stop}, take profit ${g.target}. Reward to risk ${g.rr.toFixed(2)}.`} className="mt-2 w-full font-mono text-[12px]">
      {[50, 92, 135, 178, 220].map(v => <line key={v} x1="20" x2="620" y1={v} y2={v} className="stroke-border" strokeDasharray="3 6" />)}
      <rect x="40" y={Math.min(entryY, targetY)} width="360" height={Math.abs(entryY - targetY)} className="fill-bullish/10" />
      <rect x="40" y={Math.min(entryY, stopY)} width="360" height={Math.abs(entryY - stopY)} className="fill-bearish/10" />
      {[{ label: "TP", value: g.target, tone: "stroke-bullish text-bullish" }, { label: "ENTRY", value: g.entry, tone: "stroke-primary text-primary" }, { label: "SL", value: g.stop, tone: "stroke-bearish text-bearish" }].map(level => <g key={level.label} className={level.tone}>
        <line x1="20" x2="420" y1={y(level.value)} y2={y(level.value)} strokeWidth="1.5" strokeDasharray={level.label === "ENTRY" ? undefined : "5 4"} />
        <text x="440" y={y(level.value) + 4} fill="currentColor" stroke="none">{level.label} {format(level.value)}</text>
      </g>)}
      <text x="20" y="265" className="fill-muted-foreground" stroke="none">LEVEL SCHEMATIC · NOT A PRICE FORECAST</text>
    </svg>
    <div className="grid grid-cols-3 gap-2 border-t border-border pt-3">
      {[{ label: "Stop distance", value: `${g.stopPct.toFixed(2)}%` }, { label: "Risk / unit", value: format(g.risk) }, { label: "Reward / unit", value: format(g.reward) }].map(item => <div key={item.label}><p className="text-[10px] text-muted-foreground">{item.label}</p><p className="num mt-1 text-sm">{item.value}</p></div>)}
    </div>
    {plan.symbol === "NAS100" && <p className="mt-3 text-xs text-warning">QQQ proxy prices — not NAS100 execution levels. Confirm your broker’s NAS100 chart before sizing.</p>}
  </section>;
}

function Gauge({ label, value, percent, danger = false }: { label: string; value: string; percent: number | null; danger?: boolean }) {
  const clamped = percent === null ? 0 : Math.min(100, Math.max(0, percent));
  return <div className="flex min-w-0 items-center gap-3 border-b border-border py-4">
    <svg viewBox="0 0 44 44" className="size-12 shrink-0 -rotate-90" role="img" aria-label={`${label}: ${percent === null ? "unavailable" : `${percent.toFixed(0)} percent`}`}>
      <circle cx="22" cy="22" r="18" fill="none" strokeWidth="3" className="stroke-muted" />
      <circle cx="22" cy="22" r="18" fill="none" strokeWidth="3" pathLength="100" strokeDasharray={`${clamped} 100`} className={danger ? "stroke-bearish" : "stroke-primary"} />
    </svg><div className="min-w-0"><p className="label-xs">{label}</p><p className="num mt-1 break-words text-sm">{value}</p></div>
  </div>;
}

export function AccountRiskDisplays() {
  const { user } = useSession();
  const guard = useRiskGuard();
  const trades = useQuery({ queryKey: ["analyst-exposure", user?.id], queryFn: listTrades, enabled: !!user, refetchInterval: 60_000 });
  const open = trades.data?.filter(t => t.net_gain === null && t.exit_price === null) ?? [];
  const covered = open.filter(t => {
    if (t.entry_price === null || t.stop_loss === null || t.entry_price <= 0 || t.stop_loss <= 0) return false;
    const side = t.side.toLowerCase();
    return (side === "buy" || side === "long") ? t.stop_loss < t.entry_price : (side === "sell" || side === "short") && t.stop_loss > t.entry_price;
  }).length;
  const lossLimit = guard.limits.max_daily_loss;
  const tradeLimit = guard.limits.max_trades_per_day;
  return <section aria-label="Account risk" className="border-t border-border py-4">
    <div className="flex items-center justify-between gap-2"><h2 className="label-xs">Account risk</h2><ShieldCheck className={`size-4 ${guard.locked ? "text-bearish" : "text-muted-foreground"}`} /></div>
    {!user ? <div className="py-6"><LockKeyhole className="mb-3 size-5 text-muted-foreground" /><p className="mb-3 text-xs text-muted-foreground">Sign in to see your journal risk and daily limits.</p><Button asChild variant="outline" size="sm"><Link to="/auth">Sign in</Link></Button></div> : <>
      <Gauge label="Daily loss budget" value={!guard.ready ? "Unavailable" : lossLimit && lossLimit > 0 ? `${Math.max(0, -guard.pnlToday).toFixed(2)} / ${lossLimit.toFixed(2)}` : "Limit not set"} percent={guard.ready && lossLimit && lossLimit > 0 ? Math.max(0, -guard.pnlToday) / lossLimit * 100 : null} danger={guard.lossHit} />
      <Gauge label="Daily trade allowance" value={!guard.ready ? "Unavailable" : tradeLimit && tradeLimit > 0 ? `${guard.tradesToday} / ${tradeLimit}` : "Limit not set"} percent={guard.ready && tradeLimit && tradeLimit > 0 ? guard.tradesToday / tradeLimit * 100 : null} danger={guard.countHit} />
      <Gauge label="Open entries with stops" value={!trades.data ? "Unavailable" : open.length ? `${covered} / ${open.length}` : "No open journal entries"} percent={trades.data && open.length ? covered / open.length * 100 : null} danger={covered < open.length} />
      {guard.locked && <p role="alert" className="mt-3 text-xs text-bearish">{guard.reason}</p>}
      {trades.isError && <p role="alert" className="mt-3 text-xs text-warning">Journal risk could not be loaded.</p>}
      <Button asChild variant="outline" size="sm" className="mt-4"><Link to="/risk">Review risk limits</Link></Button>
    </>}
    <p className="mt-3 text-[10px] text-muted-foreground">Journal records only. Broker positions, leverage and live exposure are not connected.</p>
  </section>;
}