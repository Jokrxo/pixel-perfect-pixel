import { ShieldAlert, ShieldCheck } from "lucide-react";

import { useRiskGuard } from "@/lib/risk-guard";

export function RiskGuardBanner() {
  const g = useRiskGuard();
  if (!g.signedIn || !g.ready) return null;
  const noLimits = g.limits.max_daily_loss === null && g.limits.max_trades_per_day === null;
  return (
    <div
      className={`mt-3 flex flex-wrap items-center gap-3 rounded-md border px-3 py-2 text-xs ${
        g.locked ? "border-destructive/50 bg-destructive/10 text-destructive" : "border-border bg-secondary text-muted-foreground"
      }`}
    >
      {g.locked ? <ShieldAlert className="size-4" /> : <ShieldCheck className="size-4 text-primary" />}
      <span className="font-mono uppercase tracking-[0.15em]">
        {g.locked ? g.reason : noLimits ? "Daily risk guard off — set limits in the risk planner" : "Risk guard: within limits"}
      </span>
      <span className="ml-auto font-mono tabular-nums">
        Today: {g.tradesToday}
        {g.limits.max_trades_per_day ? `/${g.limits.max_trades_per_day}` : ""} trades · P&L {g.pnlToday.toFixed(2)}
        {g.limits.max_daily_loss ? ` (limit −${g.limits.max_daily_loss})` : ""}
      </span>
    </div>
  );
}
