import type { SymbolState } from "@/lib/ict-types";

const biasTone: Record<string, string> = {
  Bullish: "text-bullish border-bullish/40 bg-bullish/10",
  Bearish: "text-bearish border-bearish/40 bg-bearish/10",
  Neutral: "text-neutral border-border bg-muted/40",
};

const phaseTone: Record<string, string> = {
  Accumulation: "text-neutral",
  Manipulation: "text-warning",
  Expansion: "text-primary",
};

function fmt(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function SymbolCard({ state }: { state: SymbolState }) {
  const aligned =
    (state.bias === "Bullish" && state.phase.direction === "bullish") ||
    (state.bias === "Bearish" && state.phase.direction === "bearish");

  return (
    <article className="console-section h-full p-4 transition-colors hover:border-primary/40">
      <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h3 className="font-mono text-sm font-semibold">{state.symbol}</h3>
          <p className="num mt-1 text-2xl font-medium">{fmt(state.price)}</p>
        </div>
        <span
          className={`rounded-md border px-2.5 py-1 font-mono text-[10px] uppercase ${biasTone[state.bias]}`}
        >
          {state.bias}
        </span>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="label-xs">Power of Three</p>
          <p className={`mt-1 font-mono text-xs font-semibold uppercase ${phaseTone[state.phase.phase]}`}>
            {state.phase.phase}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            15M range {fmt(state.phase.range_low)} – {fmt(state.phase.range_high)}
          </p>
        </div>
        <div>
          <p className="label-xs">Confidence</p>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.round(state.confidence * 100)}%` }}
            />
          </div>
          <p className="num mt-1 text-xs text-muted-foreground">
            {Math.round(state.confidence * 100)}%
          </p>
        </div>
      </div>

      {aligned && state.phase.phase === "Expansion" && (
        <p className="mt-4 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 font-mono text-[10px] uppercase text-primary">
          Confluence: bias + expansion aligned
        </p>
      )}

      <div className="mt-4 border-t border-border pt-4">
        <p className="label-xs">Why</p>
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          {state.reasons.map((reason) => (
            <li key={reason} className="flex gap-2">
              <span className="text-primary">·</span>
              {reason}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
        <LevelList title="Fair value gaps" rows={state.levels.fair_value_gaps.map(zone)} />
        <LevelList title="Order blocks" rows={state.levels.order_blocks.map(zone)} />
        <LevelList
          title="Liquidity"
          rows={state.levels.liquidity.map((l) => ({
            key: `${l.kind}-${l.time}`,
            label: l.kind === "swing_high" ? "High" : "Low",
            value: fmt(l.price ?? 0),
            tone: l.kind === "swing_high" ? "text-bearish" : "text-bullish",
          }))}
        />
      </div>
    </article>
  );
}

function zone(level: { direction?: string; low?: number; high?: number; time: string }) {
  return {
    key: `${level.direction}-${level.time}`,
    label: level.direction === "bullish" ? "Bullish" : "Bearish",
    value: `${fmt(level.low ?? 0)} – ${fmt(level.high ?? 0)}`,
    tone: level.direction === "bullish" ? "text-bullish" : "text-bearish",
  };
}

function LevelList({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; label: string; value: string; tone: string }[];
}) {
  return (
    <div>
      <p className="label-xs">{title}</p>
      <ul className="mt-2 space-y-1.5">
        {rows.length === 0 && <li className="text-xs text-muted-foreground">None detected</li>}
        {rows.map((row) => (
          <li key={row.key} className="flex items-baseline justify-between gap-2">
            <span className={`font-mono text-[10px] uppercase ${row.tone}`}>
              {row.label}
            </span>
            <span className="num text-xs text-foreground">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
