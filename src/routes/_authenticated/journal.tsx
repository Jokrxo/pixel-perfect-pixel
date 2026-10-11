import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip as ReTooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { BrainCircuit, Crown, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteTrade, insertTrade, listTrades, summarise, type Trade } from "@/lib/journal";
import { reviewMyTrades } from "@/lib/journal-review.functions";

export const Route = createFileRoute("/_authenticated/journal")({
  head: () => ({
    meta: [
      { title: "Trading journal — Billionaires Club FX" },
      {
        name: "description",
        content:
          "Log every trade — pair, side, lots, entry price, duration, net gain — and watch your equity curve, win rate and profit factor build.",
      },
      { property: "og:title", content: "Trading journal — Billionaires Club FX" },
      {
        property: "og:description",
        content: "Log trades and track win rate, profit factor and equity growth.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JournalPage,
});

const emptyForm = {
  trade_date: new Date().toISOString().slice(0, 10),
  trade_time: "",
  market_conditions: "",
  asset_class: "Forex",
  account_balance: "",
  side: "Buy",
  lots: "",
  pair: "",
  entry_price: "",
  exit_price: "",
  stop_loss: "",
  take_profit: "",
  cost: "",
  net_gain: "",
  pct: "",
  duration_minutes: "",
  notes: "",
};

function num(value: string) {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function money(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function JournalPage() {
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const trades = useQuery({ queryKey: ["journal-trades"], queryFn: listTrades });
  const rows = trades.data ?? [];
  const stats = useMemo(() => summarise(rows), [rows]);

  const add = useMutation({
    mutationFn: () =>
      insertTrade({
        trade_date: form.trade_date,
        trade_time: form.trade_time || null,
        market_conditions: form.market_conditions || null,
        asset_class: form.asset_class,
        account_balance: num(form.account_balance),
        side: form.side,
        lots: num(form.lots),
        pair: form.pair.toUpperCase(),
        entry_price: num(form.entry_price),
        exit_price: num(form.exit_price),
        stop_loss: num(form.stop_loss),
        take_profit: num(form.take_profit),
        cost: num(form.cost),
        net_gain: num(form.net_gain),
        pct: num(form.pct),
        duration_minutes: num(form.duration_minutes),
        notes: form.notes || null,
      }),
    onSuccess: () => {
      toast.success("Trade recorded.");
      setForm({ ...emptyForm, account_balance: form.account_balance });
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["journal-trades"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save the trade."),
  });

  const remove = useMutation({
    mutationFn: deleteTrade,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["journal-trades"] }),
    onError: () => toast.error("Could not remove that entry."),
  });

  const [review, setReview] = useState<string | null>(null);
  const coach = useMutation({
    mutationFn: () => reviewMyTrades(),
    onSuccess: (result) => {
      if (result.available) {
        setReview(result.review);
      } else {
        toast.info(result.reason);
      }
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "The coach review failed."),
  });

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1500px]">
        <header className="console-enter flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
              <Crown className="size-5" />
            </span>
            <div>
              <p className="label-xs">The Billionaires Club FX</p>
              <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Trading journal</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Every trade you log builds your win rate, profit factor and equity curve.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="font-mono text-[11px] uppercase"
              disabled={coach.isPending}
              onClick={() => coach.mutate()}
            >
              <BrainCircuit /> {coach.isPending ? "Reviewing…" : "AI coach review"}
            </Button>
            <Button className="font-mono text-[11px] uppercase" onClick={() => setOpen((v) => !v)}>
              <Plus /> {open ? "Close form" : "New entry"}
            </Button>
          </div>
        </header>

        {review && (
          <section className="console-section console-enter mt-4 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="label-xs">AI coach — review of your journal</p>
              <button
                className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground"
                onClick={() => setReview(null)}
              >
                Dismiss
              </button>
            </div>
            <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{review}</div>
          </section>
        )}

        <section className="console-enter mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label="Net result" value={money(stats.totalNet)} tone={stats.totalNet >= 0 ? "text-bullish" : "text-bearish"} />
          <Stat label="Win rate" value={`${stats.winRate.toFixed(0)}%`} tone="text-primary" />
          <Stat
            label="Profit factor"
            value={Number.isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : "∞"}
            tone={stats.profitFactor >= 1 ? "text-bullish" : "text-bearish"}
          />
          <Stat label="Trades logged" value={`${stats.total}`} tone="text-foreground" />
          <Stat label="Avg duration" value={stats.avgDuration ? `${Math.round(stats.avgDuration)} min` : "—"} tone="text-foreground" />
        </section>

        {open && (
          <section className="console-section mt-3 p-4">
            <p className="label-xs">Record a trade</p>
            <form
              className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
              onSubmit={(event) => {
                event.preventDefault();
                add.mutate();
              }}
            >
              <Field label="Date" type="date" value={form.trade_date} onChange={(v) => setForm({ ...form, trade_date: v })} required />
              <Field label="Time" type="time" value={form.trade_time} onChange={(v) => setForm({ ...form, trade_time: v })} />
              <div className="grid gap-2">
                <Label className="label-xs">Buy / Sell</Label>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs"
                  value={form.side}
                  onChange={(e) => setForm({ ...form, side: e.target.value })}
                >
                  <option>Buy</option>
                  <option>Sell</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label className="label-xs">Market</Label>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs"
                  value={form.asset_class}
                  onChange={(e) => setForm({ ...form, asset_class: e.target.value })}
                >
                  <option>Forex</option>
                  <option>Stocks</option>
                  <option>Futures</option>
                </select>
              </div>
              <Field label="Pair" value={form.pair} onChange={(v) => setForm({ ...form, pair: v })} placeholder="XAUUSD" required />
              <Field label="Lots" value={form.lots} onChange={(v) => setForm({ ...form, lots: v })} placeholder="0.50" />
              <Field label="Entry size (price)" value={form.entry_price} onChange={(v) => setForm({ ...form, entry_price: v })} />
              <Field label="Exit price" value={form.exit_price} onChange={(v) => setForm({ ...form, exit_price: v })} />
              <Field label="Stop loss" value={form.stop_loss} onChange={(v) => setForm({ ...form, stop_loss: v })} />
              <Field label="Take profit" value={form.take_profit} onChange={(v) => setForm({ ...form, take_profit: v })} />
              <Field label="Cost" value={form.cost} onChange={(v) => setForm({ ...form, cost: v })} />
              <Field label="Net gain" value={form.net_gain} onChange={(v) => setForm({ ...form, net_gain: v })} />
              <Field label="%" value={form.pct} onChange={(v) => setForm({ ...form, pct: v })} />
              <Field
                label="Duration (min)"
                value={form.duration_minutes}
                onChange={(v) => setForm({ ...form, duration_minutes: v })}
              />
              <Field label="Account balance" value={form.account_balance} onChange={(v) => setForm({ ...form, account_balance: v })} />
              <Field
                label="Market conditions"
                value={form.market_conditions}
                onChange={(v) => setForm({ ...form, market_conditions: v })}
                placeholder="London expansion"
              />
              <div className="grid gap-2 sm:col-span-2 lg:col-span-4">
                <Label className="label-xs">Special notes</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" disabled={add.isPending} className="font-mono text-[11px] uppercase">
                  Save entry
                </Button>
              </div>
            </form>
          </section>
        )}

        <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <section className="console-section overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="font-mono text-sm font-semibold uppercase">Entries</h2>
              <span className="label-xs">{rows.length} recorded</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-primary/15">
                  <tr className="font-mono text-[10px] uppercase text-primary">
                    {["Time", "Buy / Sell", "Lots", "Pair", "Price", "Cost", "Net gain", "%", "Duration", ""].map((head) => (
                      <th key={head} className="px-3 py-2 font-semibold">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-3 py-8 text-center text-sm text-muted-foreground">
                        No entries yet. Record your first trade to start tracking progress.
                      </td>
                    </tr>
                  )}
                  {rows.map((trade: Trade) => (
                    <tr key={trade.id} className="border-t border-dashed border-border num text-xs">
                      <td className="px-3 py-2">
                        <span className="block">{trade.trade_time?.slice(0, 5) ?? "—"}</span>
                        <span className="block text-[10px] text-muted-foreground">{trade.trade_date}</span>
                      </td>
                      <td className={`px-3 py-2 ${trade.side === "Buy" ? "text-bullish" : "text-bearish"}`}>{trade.side}</td>
                      <td className="px-3 py-2">{money(trade.lots)}</td>
                      <td className="px-3 py-2 font-semibold">{trade.pair}</td>
                      <td className="px-3 py-2">{money(trade.entry_price)}</td>
                      <td className="px-3 py-2">{money(trade.cost)}</td>
                      <td className={`px-3 py-2 ${(trade.net_gain ?? 0) >= 0 ? "text-bullish" : "text-bearish"}`}>
                        {money(trade.net_gain)}
                      </td>
                      <td className="px-3 py-2">{trade.pct === null ? "—" : `${money(trade.pct)}%`}</td>
                      <td className="px-3 py-2">{trade.duration_minutes ? `${trade.duration_minutes}m` : "—"}</td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${trade.pair} entry`}
                          onClick={() => remove.mutate(trade.id)}
                        >
                          <Trash2 className="text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="grid content-start gap-3">
            <section className="console-section p-4">
              <p className="label-xs">Progress</p>
              <h2 className="mt-1 font-mono text-sm font-semibold uppercase">Equity curve</h2>
              <div className="mt-3 h-44">
                {stats.equity.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.equity}>
                      <defs>
                        <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.45} />
                          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="index" hide />
                      <YAxis hide domain={["auto", "auto"]} />
                      <ReTooltip
                        contentStyle={{
                          background: "var(--color-card)",
                          border: "1px solid var(--color-border)",
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="equity"
                        stroke="var(--color-primary)"
                        strokeWidth={2}
                        fill="url(#equityFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="pt-10 text-center text-sm text-muted-foreground">
                    Log at least two closed trades to see your curve.
                  </p>
                )}
              </div>
            </section>

            <section className="console-section divide-y divide-border">
              <Row label="Wins" value={`${stats.wins}`} />
              <Row label="Losses" value={`${stats.losses}`} />
              <Row label="Average win" value={money(stats.avgWin)} />
              <Row label="Average loss" value={money(stats.avgLoss)} />
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <article className="console-section p-4">
      <p className="label-xs">{label}</p>
      <p className={`mt-2 font-mono text-lg font-semibold ${tone}`}>{value}</p>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="label-xs">{label}</span>
      <span className="num text-sm">{value}</span>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <Label className="label-xs">{label}</Label>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="font-mono text-xs"
      />
    </div>
  );
}
