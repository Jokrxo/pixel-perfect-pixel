import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpenCheck, CheckCircle2, Circle, ScrollText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MONEY_RULES, SETUPS } from "@/lib/playbook";

export const Route = createFileRoute("/_authenticated/playbook")({
  head: () => ({
    meta: [
      { title: "Setup playbook — Billionaires Club FX" },
      {
        name: "description",
        content:
          "Candlestick setups, entry and stop rules, and money-management limits taken from your trading e-books, as tickable checklists.",
      },
      { property: "og:title", content: "Setup playbook — Billionaires Club FX" },
      {
        property: "og:description",
        content: "Tick off the conditions of each setup before you take the trade.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlaybookPage,
});

function PlaybookPage() {
  const [activeId, setActiveId] = useState(SETUPS[0]!.id);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const setup = useMemo(() => SETUPS.find((item) => item.id === activeId)!, [activeId]);
  const ticks = setup.conditions.filter((_, index) => checked[`${setup.id}-${index}`]).length;
  const ready = ticks === setup.conditions.length;

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1300px]">
        <header className="console-enter flex items-start gap-3 border-b border-border pb-5">
          <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <BookOpenCheck className="size-5" />
          </span>
          <div>
            <p className="label-xs">From your e-books</p>
            <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Setup playbook</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              The setups and money rules from The Candlestick Trading Bible and your Forex tutorial. Tick
              every condition before you take a trade.
            </p>
          </div>
        </header>

        <Link
          to="/quant-guide"
          className="mt-4 flex items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary/10 px-4 py-3 text-sm transition-colors hover:bg-primary/15"
        >
          <span>
            Before you trade a setup systematically, validate it: backtest, critic, deflated Sharpe,
            walk-forward.
          </span>
          <span className="shrink-0 font-mono text-[11px] uppercase text-primary">Quant guide →</span>
        </Link>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(220px,0.6fr)_minmax(0,1.4fr)]">
          <section className="console-section overflow-hidden">
            <div className="border-b border-border px-4 py-3">
              <p className="label-xs">Setups</p>
            </div>
            <div className="divide-y divide-border">
              {SETUPS.map((item) => {
                const done = item.conditions.filter((_, index) => checked[`${item.id}-${index}`]).length;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`block w-full px-4 py-3 text-left transition-colors hover:bg-secondary/60 ${
                      item.id === activeId ? "bg-secondary" : ""
                    }`}
                  >
                    <p className="label-xs">{item.bias}</p>
                    <p className="mt-1 text-sm font-medium">{item.name}</p>
                    <p className="num mt-1 text-[11px] text-muted-foreground">
                      {done} / {item.conditions.length} conditions
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid gap-3">
            <section className="console-section p-4">
              <p className="label-xs">{setup.source}</p>
              <h2 className="mt-1 font-mono text-lg font-semibold">{setup.name}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{setup.summary}</p>

              <ul className="mt-4 divide-y divide-border border-y border-border">
                {setup.conditions.map((condition, index) => {
                  const key = `${setup.id}-${index}`;
                  const on = !!checked[key];
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="flex w-full items-start gap-3 py-3 text-left"
                      >
                        {on ? (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bullish" />
                        ) : (
                          <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className={`text-sm ${on ? "" : "text-muted-foreground"}`}>{condition}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div
                className={`mt-4 rounded-md border px-3 py-3 text-sm ${
                  ready ? "border-bullish/40 bg-bullish/10" : "border-warning/40 bg-warning/10"
                }`}
              >
                {ready
                  ? "Every condition is met. Size the trade on the risk planner before you place it."
                  : `${setup.conditions.length - ticks} condition(s) still missing — the books say to skip it.`}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Detail label="Entry" value={setup.entry} />
                <Detail label="Stop loss" value={setup.stop} />
                <Detail label="Target" value={setup.target} />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm" className="font-mono text-[10px] uppercase">
                  <a href="/risk">Size this trade</a>
                </Button>
                <Button asChild size="sm" variant="outline" className="font-mono text-[10px] uppercase">
                  <a href="/journal">Log a trade</a>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="font-mono text-[10px] uppercase"
                  onClick={() => setChecked({})}
                >
                  Reset checklist
                </Button>
              </div>
            </section>

            <section className="console-section overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <ScrollText className="size-4 text-primary" />
                <h2 className="font-mono text-sm font-semibold uppercase">Money rules</h2>
              </div>
              <ul className="divide-y divide-border">
                {MONEY_RULES.map((item) => (
                  <li key={item.rule} className="px-4 py-3">
                    <p className="text-sm">{item.rule}</p>
                    <p className="label-xs mt-1">{item.source}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-secondary/40 p-3">
      <p className="label-xs">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}
