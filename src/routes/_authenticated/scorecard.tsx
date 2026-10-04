import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo } from "react";
import { Target } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { scoreSignals } from "@/lib/scorecard.functions";

export const Route = createFileRoute("/_authenticated/scorecard")({
  head: () => ({
    meta: [
      { title: "Signal scorecard — Billionaires Club FX" },
      { name: "description", content: "Every computed signal saved and scored automatically as a win, loss or expiry." },
      { property: "og:title", content: "Signal scorecard — Billionaires Club FX" },
      { property: "og:description", content: "See how often each signal setup actually hits its target." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScorecardPage,
});

type Row = {
  id: string;
  symbol: string;
  side: string;
  pattern: string | null;
  entry: number;
  stop: number;
  target: number;
  status: string;
  candle_time: string | null;
  created_at: string;
  resolved_at: string | null;
};

function statusClass(s: string) {
  if (s === "win") return "text-primary";
  if (s === "loss") return "text-destructive";
  return "text-muted-foreground";
}

function ScorecardPage() {
  const qc = useQueryClient();
  const score = useServerFn(scoreSignals);
  const list = useQuery({
    queryKey: ["signal-log"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("signal_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return data as Row[];
    },
  });
  const rescore = useMutation({
    mutationFn: () => score(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["signal-log"] }),
  });
  useEffect(() => {
    rescore.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = list.data ?? [];
  const stats = useMemo(() => {
    const by = new Map<string, { wins: number; losses: number; open: number }>();
    for (const r of rows) {
      const key = r.pattern ?? "Unknown";
      const s = by.get(key) ?? { wins: 0, losses: 0, open: 0 };
      if (r.status === "win") s.wins++;
      else if (r.status === "loss") s.losses++;
      else if (r.status === "open") s.open++;
      by.set(key, s);
    }
    const wins = rows.filter((r) => r.status === "win").length;
    const losses = rows.filter((r) => r.status === "loss").length;
    return { by: [...by.entries()], wins, losses, open: rows.filter((r) => r.status === "open").length };
  }, [rows]);
  const decided = stats.wins + stats.losses;

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1100px]">
        <header className="console-enter flex items-start gap-3 border-b border-border pb-5">
          <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <Target className="size-5" />
          </span>
          <div className="flex-1">
            <p className="label-xs">Signal history</p>
            <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Signal scorecard</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Every setup the engine flags while you're signed in is saved here, then checked against later
              candles: stop touched first = loss, 2R target first = win, nothing after 3 days = expired.
            </p>
          </div>
          <button
            type="button"
            onClick={() => rescore.mutate()}
            disabled={rescore.isPending}
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] hover:bg-accent disabled:opacity-50"
          >
            {rescore.isPending ? "Scoring…" : "Re-score"}
          </button>
        </header>

        <section className="mt-4 grid gap-3 sm:grid-cols-4">
          <Kpi label="Signals saved" value={`${rows.length}`} />
          <Kpi label="Hit rate" value={decided ? `${((stats.wins / decided) * 100).toFixed(0)}%` : "—"} />
          <Kpi label="Wins / losses" value={`${stats.wins} / ${stats.losses}`} />
          <Kpi label="Still open" value={`${stats.open}`} />
        </section>

        <section className="console-section mt-4 p-4">
          <p className="label-xs">By setup</p>
          {stats.by.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              No signals yet — keep the Live markets page open while signed in and setups will be saved automatically.
            </p>
          ) : (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {stats.by.map(([name, s]) => {
                const d = s.wins + s.losses;
                return (
                  <div key={name} className="flex items-center justify-between rounded border border-border px-3 py-2 text-xs">
                    <span>{name}</span>
                    <span className="font-mono tabular-nums">
                      {s.wins}W · {s.losses}L · {s.open} open · {d ? `${((s.wins / d) * 100).toFixed(0)}%` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="console-section mt-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                <th className="px-3 py-2">Candle (UTC)</th>
                <th className="px-3 py-2">Symbol</th>
                <th className="px-3 py-2">Side</th>
                <th className="px-3 py-2">Setup</th>
                <th className="px-3 py-2">Entry</th>
                <th className="px-3 py-2">Stop</th>
                <th className="px-3 py-2">Target</th>
                <th className="px-3 py-2">Result</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/60 font-mono tabular-nums">
                  <td className="px-3 py-2">{r.candle_time ?? r.created_at.slice(0, 16)}</td>
                  <td className="px-3 py-2">{r.symbol}</td>
                  <td className="px-3 py-2 uppercase">{r.side}</td>
                  <td className="px-3 py-2 font-sans">{r.pattern}</td>
                  <td className="px-3 py-2">{Number(r.entry).toFixed(2)}</td>
                  <td className="px-3 py-2">{Number(r.stop).toFixed(2)}</td>
                  <td className="px-3 py-2">{Number(r.target).toFixed(2)}</td>
                  <td className={`px-3 py-2 uppercase ${statusClass(r.status)}`}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-3">
      <p className="label-xs">{label}</p>
      <p className="mt-1 font-mono text-xl tabular-nums">{value}</p>
    </div>
  );
}
