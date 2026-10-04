import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { PieChart } from "lucide-react";

import { listTrades, type Trade } from "@/lib/journal";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Performance analytics — Billionaires Club FX" },
      { name: "description", content: "Your journal broken down by pair, setup, session, weekday and side, with drawdown and streaks." },
      { property: "og:title", content: "Performance analytics — Billionaires Club FX" },
      { property: "og:description", content: "Find where you make and lose money." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AnalyticsPage,
});

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function session(t: string | null) {
  if (!t) return "No time";
  const h = Number(t.slice(0, 2));
  if (h < 9) return "Asia (00–09)";
  if (h < 14) return "London (09–14)";
  if (h < 22) return "New York (14–22)";
  return "Late (22–24)";
}

type Bucket = { key: string; n: number; wins: number; net: number };

function group(trades: Trade[], keyOf: (t: Trade) => string): Bucket[] {
  const m = new Map<string, Bucket>();
  for (const t of trades) {
    const k = keyOf(t);
    const b = m.get(k) ?? { key: k, n: 0, wins: 0, net: 0 };
    b.n++;
    if ((t.net_gain ?? 0) > 0) b.wins++;
    b.net += t.net_gain ?? 0;
    m.set(k, b);
  }
  return [...m.values()].sort((a, b) => b.net - a.net);
}

function AnalyticsPage() {
  const q = useQuery({ queryKey: ["journal-trades"], queryFn: listTrades });
  const closed = useMemo(() => (q.data ?? []).filter((t) => t.net_gain !== null), [q.data]);

  const extra = useMemo(() => {
    const ordered = [...closed].sort((a, b) =>
      `${a.trade_date}${a.trade_time ?? ""}`.localeCompare(`${b.trade_date}${b.trade_time ?? ""}`),
    );
    let eq = 0;
    let peak = 0;
    let maxDd = 0;
    let curW = 0;
    let curL = 0;
    let bestW = 0;
    let worstL = 0;
    for (const t of ordered) {
      eq += t.net_gain ?? 0;
      peak = Math.max(peak, eq);
      maxDd = Math.max(maxDd, peak - eq);
      if ((t.net_gain ?? 0) > 0) {
        curW++;
        curL = 0;
      } else if ((t.net_gain ?? 0) < 0) {
        curL++;
        curW = 0;
      }
      bestW = Math.max(bestW, curW);
      worstL = Math.max(worstL, curL);
    }
    const last = ordered[ordered.length - 1];
    const current = !last ? "—" : (last.net_gain ?? 0) > 0 ? `${curW} wins` : `${curL} losses`;
    const expectancy = ordered.length ? eq / ordered.length : 0;
    return { maxDd, bestW, worstL, current, expectancy };
  }, [closed]);

  const tables: Array<[string, Bucket[]]> = [
    ["By pair", group(closed, (t) => t.pair)],
    ["By setup", group(closed, (t) => t.setup ?? "Not tagged")],
    ["By session (your time)", group(closed, (t) => session(t.trade_time))],
    ["By weekday", group(closed, (t) => DAYS[new Date(`${t.trade_date}T12:00:00`).getDay()]!)],
    ["By side", group(closed, (t) => t.side)],
  ];

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1100px]">
        <header className="console-enter flex items-start gap-3 border-b border-border pb-5">
          <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <PieChart className="size-5" />
          </span>
          <div>
            <p className="label-xs">Progress</p>
            <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Performance analytics</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Built from your closed journal trades (those with a net gain filled in). Keep the edges, cut the leaks.
            </p>
          </div>
        </header>

        <section className="mt-4 grid gap-3 sm:grid-cols-5">
          <Kpi label="Closed trades" value={`${closed.length}`} />
          <Kpi label="Expectancy / trade" value={extra.expectancy.toFixed(2)} />
          <Kpi label="Max drawdown" value={extra.maxDd.toFixed(2)} />
          <Kpi label="Best / worst streak" value={`${extra.bestW}W / ${extra.worstL}L`} />
          <Kpi label="Current streak" value={extra.current} />
        </section>

        {closed.length === 0 && (
          <p className="panel mt-4 p-4 text-xs text-muted-foreground">
            No closed trades yet — log trades with a net gain in the journal and the breakdowns appear here.
          </p>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {tables.map(([title, rows]) =>
            rows.length ? (
              <section key={title} className="console-section p-4">
                <p className="label-xs">{title}</p>
                <table className="mt-2 w-full text-xs">
                  <thead>
                    <tr className="text-left font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                      <th className="py-1">Group</th>
                      <th className="py-1 text-right">Trades</th>
                      <th className="py-1 text-right">Win rate</th>
                      <th className="py-1 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.key} className="border-t border-border/60 font-mono tabular-nums">
                        <td className="py-1.5 font-sans">{r.key}</td>
                        <td className="py-1.5 text-right">{r.n}</td>
                        <td className="py-1.5 text-right">{((r.wins / r.n) * 100).toFixed(0)}%</td>
                        <td className={`py-1.5 text-right ${r.net >= 0 ? "text-primary" : "text-destructive"}`}>
                          {r.net.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null,
          )}
        </div>
      </div>
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-3">
      <p className="label-xs">{label}</p>
      <p className="mt-1 font-mono text-lg tabular-nums">{value}</p>
    </div>
  );
}
