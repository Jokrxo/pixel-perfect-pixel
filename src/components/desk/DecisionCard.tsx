import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, Eye, MinusCircle, ShieldAlert, XCircle } from "lucide-react";

import { decisionStyle } from "@/components/desk/decision-style";
import type { CheckStatus, GateResult } from "@/lib/risk-gate";
import type { Decision } from "@/lib/risk-gate";

const checkIcon: Record<CheckStatus, { icon: typeof Eye; className: string }> = {
  pass: { icon: CheckCircle2, className: "text-bullish" },
  warn: { icon: Eye, className: "text-warning" },
  fail: { icon: XCircle, className: "text-bearish" },
  skip: { icon: MinusCircle, className: "text-muted-foreground" },
};

const fmt = (value: number | null) =>
  value === null ? "—" : value.toLocaleString(undefined, { maximumFractionDigits: 2 });

function DecisionBadge({ decision }: { decision: Decision }) {
  const style = decisionStyle[decision];
  const Icon = style.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${style.className}`}
    >
      <Icon className="size-3.5" />
      {style.label}
    </span>
  );
}

function Level({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-md border border-border bg-background/40 p-2">
      <p className="label-xs">{label}</p>
      <p className={`mt-1 font-mono text-sm ${tone ?? "text-foreground"}`}>{value}</p>
    </div>
  );
}

export function DecisionCard({
  symbol,
  label,
  gate,
  signal,
  plan,
}: {
  symbol: string;
  label: string;
  gate: GateResult;
  signal: {
    price: number | null;
    trend: string;
    pattern: string | null;
    side: string;
    entry: number | null;
    stop: number | null;
    target: number | null;
  };
  plan: {
    summary: string;
    reasoning: string;
    riskNote: string;
    entry: number | null;
    stop: number | null;
    target: number | null;
  } | null;
}) {
  const levels = plan ?? signal;
  return (
    <article className="console-section console-enter p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-semibold">{symbol}</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {label} · trend {signal.trend}
            {signal.pattern ? ` · ${signal.pattern}` : ""}
          </p>
        </div>
        <DecisionBadge decision={gate.decision} />
      </div>

      {gate.downgradedBy.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
          <span>
            The AI approved this setup but the Risk Manager{" "}
            {gate.decision === "rejected" ? "rejected" : "moved it to the watchlist"}:{" "}
            {gate.downgradedBy.join(", ")}.
          </span>
        </p>
      )}

      {plan && <p className="mt-3 text-sm">{plan.summary}</p>}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Level label="Entry" value={fmt(levels.entry)} />
        <Level label="Stop" value={fmt(levels.stop)} tone="text-bearish" />
        <Level label="Target" value={fmt(levels.target)} tone="text-bullish" />
      </div>

      {gate.sizing && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Level label="Risk" value={gate.sizing.riskAmount.toFixed(2)} />
          <Level label="Stop distance" value={`${(gate.sizing.stopPct * 100).toFixed(2)}%`} />
          <Level label="Position value" value={fmt(Math.round(gate.sizing.notional))} />
          <Level
            label="Reward : risk"
            value={gate.sizing.rewardToRisk ? `${gate.sizing.rewardToRisk.toFixed(2)} : 1` : "—"}
          />
        </div>
      )}

      {plan && <p className="mt-3 text-xs text-muted-foreground">{plan.reasoning}</p>}

      <ul className="mt-3 divide-y divide-border border-y border-border">
        {gate.checks.map((item) => {
          const { icon: Icon, className } = checkIcon[item.status];
          return (
            <li key={item.id} className="flex items-start gap-2 py-2 text-xs">
              <Icon className={`mt-0.5 size-3.5 shrink-0 ${className}`} />
              <span>
                <span className="font-medium">{item.label}</span>
                <span className="text-muted-foreground"> — {item.detail}</span>
              </span>
            </li>
          );
        })}
      </ul>

      {symbol === "NAS100" && (
        <p className="mt-3 flex items-start gap-2 text-[11px] text-muted-foreground">
          <Circle className="mt-0.5 size-3 shrink-0" />
          Levels are read from the QQQ ETF proxy. Position value is sized from the percentage stop
          distance, so it carries over to your broker&apos;s NAS100 quote — place the stop at the
          equivalent percentage distance.
        </p>
      )}

      {gate.decision === "approved" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/risk"
            className="rounded-md border border-border bg-secondary px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Size it
          </Link>
          <Link
            to="/checklist"
            className="rounded-md border border-border bg-secondary px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Pre-trade check
          </Link>
        </div>
      )}
    </article>
  );
}
