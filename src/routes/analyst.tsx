import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BrainCircuit, CheckCircle2, Eye, RefreshCw, ShieldAlert, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getAiTradePlans, type TradePlan } from "@/lib/analyst.functions";

export const Route = createFileRoute("/analyst")({
  head: () => ({
    meta: [
      { title: "AI analyst — ICT Companion" },
      {
        name: "description",
        content:
          "The AI analyst reads the live NAS100 and XAUUSD signals and writes a disciplined trade plan for each: verdict, entry, stop, target and risk note.",
      },
      { property: "og:title", content: "AI analyst — ICT Companion" },
      {
        property: "og:description",
        content: "AI trade plans with approved, watchlist and rejected verdicts for NAS100 and XAUUSD.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalystPage,
});

const verdictStyle: Record<TradePlan["verdict"], { label: string; className: string; icon: typeof Eye }> = {
  approved: {
    label: "Approved",
    className: "border-bullish/40 bg-bullish/10 text-bullish",
    icon: CheckCircle2,
  },
  watchlist: {
    label: "Watchlist",
    className: "border-warning/40 bg-warning/10 text-warning",
    icon: Eye,
  },
  rejected: {
    label: "Rejected",
    className: "border-bearish/40 bg-bearish/10 text-bearish",
    icon: XCircle,
  },
};

function fmt(value: number | null) {
  return value === null ? "—" : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function AnalystPage() {
  const plans = useQuery({
    queryKey: ["ai-trade-plans"],
    queryFn: () => getAiTradePlans(),
    staleTime: 5 * 60_000,
  });

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1200px]">
        <header className="console-enter flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
              <BrainCircuit className="size-5" />
            </span>
            <div>
              <p className="label-xs">Second set of eyes</p>
              <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">AI analyst</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                The analyst reads the live 15-minute signals, checks them against your playbook and money
                rules, and writes a trade plan per market — scan, plan, protect, decide.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="font-mono text-[11px] uppercase"
            disabled={plans.isFetching}
            onClick={() => plans.refetch()}
          >
            <RefreshCw className={plans.isFetching ? "animate-spin" : undefined} />
            {plans.isFetching ? "Analysing…" : "Run analysis"}
          </Button>
        </header>

        {plans.isPending && (
          <section className="console-section mt-4 p-6 text-sm text-muted-foreground">
            Reading the markets and writing plans…
          </section>
        )}

        {plans.data && !plans.data.available && (
          <section className="console-section mt-4 flex items-start gap-3 p-4">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">{plans.data.reason}</p>
          </section>
        )}

        {plans.data?.available && (
          <>
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Generated {new Date(plans.data.generatedAt).toLocaleTimeString()} — refreshes at most every 5 minutes
            </p>
            <section className="mt-3 grid gap-3 lg:grid-cols-2">
              {plans.data.plans.map((plan) => {
                const verdict = verdictStyle[plan.verdict] ?? verdictStyle.watchlist;
                const Icon = verdict.icon;
                return (
                  <article key={plan.symbol} className="console-section console-enter p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-semibold">{plan.symbol}</p>
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                          Bias: {plan.bias}
                          {plan.setup ? ` — ${plan.setup}` : ""}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] ${verdict.className}`}
                      >
                        <Icon className="size-3.5" />
                        {verdict.label}
                      </span>
                    </div>

                    <p className="mt-3 text-sm text-foreground">{plan.summary}</p>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <Level label="Entry" value={fmt(plan.entry)} />
                      <Level label="Stop" value={fmt(plan.stop)} tone="text-bearish" />
                      <Level label="Target" value={fmt(plan.target)} tone="text-bullish" />
                    </div>

                    <p className="mt-3 text-xs text-muted-foreground">{plan.reasoning}</p>
                    <p className="mt-2 border-t border-border pt-2 font-mono text-[10px] uppercase tracking-[0.15em] text-warning">
                      {plan.riskNote}
                    </p>

                    {plan.verdict === "approved" && (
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
              })}
            </section>

            <p className="mt-4 max-w-3xl text-xs text-muted-foreground">
              Educational context, not financial advice. The analyst applies fixed rules to live data so every
              chart gets the same review — your own confirmation and your EA stay in charge of execution.
            </p>
          </>
        )}
      </div>
    </main>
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
