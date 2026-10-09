import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { RiskGuardBanner } from "@/components/RiskGuardBanner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useRiskGuard } from "@/lib/risk-guard";
import { getSignals, type InstrumentSignal, type SignalTrend } from "@/lib/signals.functions";

function trendClass(trend: SignalTrend): string {
  if (trend === "bullish") return "border-primary/40 bg-primary/10 text-primary";
  if (trend === "bearish") return "border-destructive/40 bg-destructive/10 text-destructive";
  return "border-border bg-secondary text-muted-foreground";
}

function SignalCard({ signal, locked }: { signal: InstrumentSignal; locked: boolean }) {
  const hasSetup = signal.side !== "none" && signal.entry !== null;
  const fmt = (value: number | null) =>
    value === null ? "—" : value >= 100 ? value.toFixed(1) : value.toFixed(2);

  return (
    <article className="panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-mono text-sm uppercase tracking-[0.2em] text-primary">
            {signal.symbol}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{signal.label}</p>
        </div>
        <span
          className={`rounded border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${trendClass(signal.trend)}`}
        >
          {signal.trend}
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-mono text-2xl tabular-nums">{fmt(signal.price)}</span>
        {signal.changePercent !== null && (
          <span
            className={`font-mono text-xs tabular-nums ${signal.changePercent >= 0 ? "text-primary" : "text-destructive"}`}
          >
            {signal.changePercent >= 0 ? "+" : ""}
            {signal.changePercent}%
          </span>
        )}
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          15m
        </span>
      </div>

      {hasSetup ? (
        <div className="mt-3 rounded border border-primary/30 bg-primary/5 p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
            {signal.side === "long" ? "Long setup forming" : "Short setup forming"} — {signal.pattern}
          </p>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Entry</dt>
              <dd className="font-mono tabular-nums">{fmt(signal.entry)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Stop</dt>
              <dd className="font-mono tabular-nums">{fmt(signal.stop)}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Target (2R)</dt>
              <dd className="font-mono tabular-nums">{fmt(signal.target)}</dd>
            </div>
          </dl>
          {locked ? (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-destructive">
              Locked by your daily risk guard
            </p>
          ) : (
            <div className="mt-3 flex gap-2">
              <Link
                to="/risk"
                className="rounded border border-primary/40 bg-primary/10 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary transition-colors hover:bg-primary/20"
              >
                Size it
              </Link>
              <Link
                to="/checklist"
                className="rounded border border-border bg-secondary px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
              >
                Pre-trade check
              </Link>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 rounded border border-border bg-secondary/50 p-3 text-xs text-muted-foreground">
          {signal.pattern ? `Spotting ${signal.pattern.toLowerCase()} — ` : "No setup — "}
          {signal.reason}
        </p>
      )}

      {signal.asOf && (
        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Candle closed {signal.asOf} UTC
        </p>
      )}
    </article>
  );
}

export function SignalsPanel() {
  const fetchSignals = useServerFn(getSignals);
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["computed-signals"],
    queryFn: () => fetchSignals(),
    refetchInterval: 300_000,
  });
  const guard = useRiskGuard();
  const { user } = useSession();

  // Automatically record every setup into the signed-in user's signal history.
  useEffect(() => {
    if (!user || !data?.available) return;
    const rows = data.signals
      .filter((s) => s.side !== "none" && s.entry !== null && s.stop !== null && s.target !== null)
      .map((s) => ({
        user_id: user.id,
        symbol: s.symbol,
        side: s.side,
        pattern: s.pattern,
        entry: s.entry!,
        stop: s.stop!,
        target: s.target!,
        candle_time: s.asOf,
      }));
    if (rows.length)
      void supabase
        .from("signal_log")
        .upsert(rows, { onConflict: "user_id,symbol,side,candle_time", ignoreDuplicates: true });
  }, [data, user]);

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-mono text-sm uppercase tracking-[0.2em] text-primary">
            Computed signals
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            The engine reads live 15-minute candles, checks the 20/50 EMA trend and the playbook's
            candlestick patterns, then only flags a setup when both agree — with a stop and a 2-to-1
            target worked out for you. Educational context only; never a guarantee.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent disabled:opacity-50"
        >
          {isFetching ? "Checking…" : "Check now"}
        </button>
      </div>

      <RiskGuardBanner />

      {isLoading && <p className="panel mt-3 p-4 text-xs text-muted-foreground">Reading the market…</p>}

      {!isLoading && data && !data.available && (
        <p className="panel mt-3 p-4 text-xs text-muted-foreground">{data.reason}</p>
      )}

      {!isLoading && data?.available && (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {data.signals.map((signal) => (
            <SignalCard key={signal.symbol} signal={signal} locked={guard.locked} />
          ))}
        </div>
      )}
    </section>
  );
}
