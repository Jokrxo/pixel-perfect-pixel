import { losingStreak } from "@/lib/quant-math";
import { ResultRow, Verdict } from "@/components/quant/fields";

/** "Size for the path": what a run of consecutive full-risk losses does to the account. */
export function StreakStress({
  riskPct,
  losses = 12,
  capital = 10_000,
}: {
  riskPct: number;
  losses?: number;
  capital?: number;
}) {
  const result = losingStreak(riskPct / 100, losses, capital);
  if (!result) {
    return (
      <p className="text-sm text-muted-foreground">Enter a risk per trade between 0 and 100%.</p>
    );
  }
  const survivable = result.drawdownPct < 25;
  return (
    <div>
      <div className="divide-y divide-border">
        <ResultRow
          label={`Equity after ${losses} straight losses`}
          value={result.equityLeft.toFixed(2)}
        />
        <ResultRow label="Drawdown" value={`${result.drawdownPct.toFixed(1)}%`} emphasis />
        <ResultRow
          label="Gain needed to recover"
          value={`${result.gainToRecoverPct.toFixed(1)}%`}
        />
      </div>
      <Verdict ok={survivable}>
        {survivable
          ? `At ${riskPct}% per trade you would be down ${result.drawdownPct.toFixed(0)}% and still trading.`
          : `At ${riskPct}% per trade you would be down ${result.drawdownPct.toFixed(0)}% and need a ${result.gainToRecoverPct.toFixed(0)}% gain just to get back. Size for the path.`}
      </Verdict>
    </div>
  );
}
