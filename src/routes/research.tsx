import { createFileRoute, Link } from "@tanstack/react-router";

const artefacts = [
  {
    title: "Liquidity vs FVG",
    type: "Diagram",
    summary: "Clarifies how liquidity sweeps and fair value gaps differ as price magnets and reaction zones.",
    href: "/01_liquidity_vs_fvg.png",
  },
  {
    title: "Power of Three",
    type: "Diagram",
    summary: "Maps accumulation, manipulation, and expansion with a simple 15-minute decision framework.",
    href: "/02_power_of_three.png",
  },
  {
    title: "News spike example",
    type: "Chart",
    summary: "Shows how news events create short-lived volatility and why news mode should stand aside.",
    href: "/03_news_spike_example.png",
  },
  {
    title: "Dollar / Gold inverse",
    type: "Reference",
    summary: "Adds macro context for USD strength and XAUUSD tension as part of broader higher-timeframe bias.",
    href: "/04_dollar_gold_inverse.png",
  },
  {
    title: "Capital isolation",
    type: "Concept",
    summary: "Frames the execution principle of setting context, then isolating the trade around structure.",
    href: "/05_capital_isolation.png",
  },
  {
    title: "Prototype prompt",
    type: "Brief",
    summary: "The original technical specification for the local Python companion service and API contract.",
    href: "/Devin_Prompt_ICT_Companion_Prototype.md",
  },
  {
    title: "Meeting notes",
    type: "Notes",
    summary: "Verbatim call notes explaining the difference between liquidity, fair value gaps, and reaction zones.",
    href: "/Zak%20-%20The%20Billionaire's%20Club%20Fx%20Zoom%20Meeting%202026-08-30-2026.md",
  },
];

const productBrief = [
  {
    heading: "Core objective",
    body:
      "Build a Python-based companion service that provides higher-timeframe context to an existing MetaTrader 5 EA without taking over execution.",
  },
  {
    heading: "Primary outputs",
    body:
      "Bias, Power of Three phase, key liquidity levels, fair value gaps, and a news-mode flag for NAS100 and XAUUSD.",
  },
  {
    heading: "System responsibility",
    body:
      "The EA stays in charge of trade entry and position management. The companion service simply calculates context and emits alerts.",
  },
  {
    heading: "Operational model",
    body:
      "Use FastAPI for a tiny local service, pull OHLC from MT5, and surface the structured data as a simple HTTP API for the EA to consume.",
  },
];

const implementationPlan = [
  "Connect to MT5 and pull Weekly, Daily, 4H, 1H, and 15M candles.",
  "Detect liquidity sweeps, order blocks, fair value gaps, and recent swing points.",
  "Compute a higher-timeframe bullish or bearish bias with confidence scoring.",
  "Classify the 15-minute phase as Accumulation, Manipulation, or Expansion.",
  "Apply a news-mode alert when high-impact events enter the configured decision window.",
  "Expose GET /bias, GET /power-of-three, GET /news-mode, and GET /health endpoints.",
  "Optionally send Telegram notifications when confluence triggers a high-probability setup.",
];

export const Route = createFileRoute("/research")({
  component: ResearchPage,
  head: () => ({
    meta: [
      { title: "ICT Companion — Research library & product brief" },
      {
        name: "description",
        content:
          "Product brief, notes, and reference artefacts for the ICT companion system and its market context model.",
      },
      { property: "og:title", content: "ICT Companion — Research library & product brief" },
      { property: "og:description", content: "Reference artefacts and product notes for the ICT market context model." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ResearchPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label-xs">Research library</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
            ICT Companion product brief
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <section className="panel mt-8 p-5 sm:p-6">
        <p className="label-xs">System vision</p>
        <p className="mt-3 max-w-3xl text-base text-foreground/90">
          This project is designed as a lightweight context engine for MetaTrader 5, not a full execution bot.
          The service reads market structure, evaluates the 15-minute Power of Three cycle, identifies key levels,
          and exposes a clean API so the EA can make high-quality decisions without losing control of execution.
        </p>
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {productBrief.map((item) => (
          <article key={item.heading} className="panel p-4">
            <p className="label-xs">{item.heading}</p>
            <p className="mt-3 text-sm text-muted-foreground">{item.body}</p>
          </article>
        ))}
      </section>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="label-xs">Reference artefacts</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
              Market structure library
            </h2>
          </div>
        </div>

        <div className="space-y-3">
          {artefacts.map((artifact) => (
            <a
              key={artifact.title}
              href={artifact.href}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/60 hover:bg-secondary/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {artifact.type}
                </p>
                <h3 className="mt-1 font-mono text-sm font-semibold uppercase tracking-[0.12em] text-foreground">
                  {artifact.title}
                </h3>
              </div>
              <p className="max-w-2xl text-sm text-muted-foreground">{artifact.summary}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="mt-10 panel p-5 sm:p-6">
        <p className="label-xs">Implementation plan</p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
          MVP build order
        </h2>
        <ol className="mt-4 space-y-3">
          {implementationPlan.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm text-muted-foreground">
              <span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-primary/50 bg-primary/10 font-mono text-[10px] text-primary">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10 panel p-5 sm:p-6">
        <p className="label-xs">Deliverables</p>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li>• Working FastAPI service that can be started with uvicorn.</li>
          <li>• Clear README with setup instructions and environment variables.</li>
          <li>• Example .env file with keys for MT5, news calendar, and Telegram notifications.</li>
          <li>• A test or debug script that prints the current bias and Power of Three phase.</li>
        </ul>
      </section>
    </main>
  );
}
