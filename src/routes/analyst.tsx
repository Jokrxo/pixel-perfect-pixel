import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BrainCircuit, CheckCircle2, Eye, RefreshCw, ShieldAlert, XCircle, ArrowUpRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AccountRiskDisplays, DecisionTracker, TradeLevelChart, ValidationRail, VerdictBoard } from "@/components/market/AnalystDisplays";
import { TradingBotStatus } from "@/components/market/TradingBotStatus";
import { getAiTradePlans, type TradePlan } from "@/lib/analyst.functions";
import { useRiskGuard } from "@/lib/risk-guard";
import { canProceedWithPlan, planGeometry } from "@/lib/trade-display";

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
  const [selected, setSelected] = useState<string | null>(null);
  const guard = useRiskGuard();
  const plans = useQuery({
    queryKey: ["ai-trade-plans"],
    queryFn: () => getAiTradePlans(),
    staleTime: 5 * 60_000,
  });
  const active = plans.data?.plans.find(p => p.symbol === selected) ?? plans.data?.plans[0];
  const verdict = active ? verdictStyle[active.verdict] : null;
  const VerdictIcon = verdict?.icon ?? Eye;
  const validLevels = active ? planGeometry(active) : null;
  const canProceed = active ? canProceedWithPlan(active, guard) : false;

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
               <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">AI trading desk</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                 NAS100 / XAUUSD · 15-minute market review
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

        <DecisionTracker fetching={plans.isFetching} available={!!plans.data?.available} failed={plans.isError || (!!plans.data && !plans.data.available)} />

        {plans.isError && <p role="alert" className="my-4 text-sm text-warning">Market analysis could not be loaded. Try running analysis again.</p>}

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
            <p className="mt-4 font-mono text-[10px] uppercase text-muted-foreground">
              Last review {new Date(plans.data.generatedAt).toISOString().replace("T", " ").slice(0, 19)} UTC · cached up to 5 minutes · not an execution approval
            </p>
            <VerdictBoard plans={plans.data.plans} selected={active?.symbol ?? null} onSelect={setSelected} />
            {plans.data.plans.length === 0 && <p className="py-6 text-sm text-muted-foreground">No instrument reviews were returned.</p>}

            <p className="mt-4 max-w-3xl text-xs text-muted-foreground">
              Educational context, not financial advice. The analyst applies fixed rules to live data so every
              chart gets the same review — your own confirmation and your EA stay in charge of execution.
            </p>
            <ValidationRail />
          </>
        )}
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            {active && verdict && <article aria-label={`${active.symbol} trade review`} className="console-enter">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div><h2 className="num text-xl font-semibold">{active.symbol}</h2><p className="mt-1 text-xs text-muted-foreground">{active.bias} bias · {active.setup ?? "No confirmed setup"}</p></div>
                <span className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 font-mono text-xs uppercase ${verdict.className}`}><VerdictIcon className="size-4" />{verdict.label}</span>
              </div>
              <p className="mb-4 text-sm">{active.summary}</p>
              <TradeLevelChart plan={active} />
              <div className="grid grid-cols-3 gap-2 py-4">
                <Level label="Entry" value={fmt(active.entry)} />
                <Level label="Stop loss" value={fmt(active.stop)} tone="text-bearish" />
                <Level label="Take profit" value={fmt(active.target)} tone="text-bullish" />
              </div>
              <h3 className="label-xs">Analyst rationale</h3><p className="mt-2 text-sm text-muted-foreground">{active.reasoning}</p>
              <p className="mt-3 border-l-2 border-warning pl-3 text-xs text-warning">{active.riskNote}</p>
              {active.verdict === "approved" && <div className="mt-4">
                <div className="flex flex-wrap gap-2">
                  {canProceed ? <><Button asChild variant="secondary" size="sm"><Link to="/risk"><ArrowUpRight />Size it</Link></Button><Button asChild variant="outline" size="sm"><Link to="/checklist"><CheckCircle2 />Pre-trade check</Link></Button></> : <><Button disabled variant="secondary" size="sm">Size it</Button><Button disabled variant="outline" size="sm">Pre-trade check</Button></>}
                </div>
                {!canProceed && <p className="mt-2 text-xs text-warning">{guard.locked ? guard.reason : !validLevels || validLevels.rr < 2 ? "Valid levels and at least 2R are required." : !guard.signedIn ? "Sign in to check your daily risk limits." : "Waiting for your daily risk check."}</p>}
              </div>}
            </article>}
          </div>
          <AccountRiskDisplays />
        </div>

        <TradingBotStatus />
      </div>
    </main>
  );
}

function Level({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 border-l border-border px-2">
      <p className="label-xs">{label}</p>
      <p className={`mt-1 break-words font-mono text-sm ${tone ?? "text-foreground"}`}>{value}</p>
    </div>
  );
}
