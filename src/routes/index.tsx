import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { SymbolCard } from "@/components/ict/SymbolCard";
import {
  DEMO_BIAS,
  DEMO_NEWS,
  type BiasResponse,
  type NewsState,
} from "@/lib/ict-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ICT Companion — NAS100 & XAUUSD dashboard" },
      {
        name: "description",
        content:
          "Higher-timeframe ICT bias, 15-minute Power of Three phase, key levels and news mode for NAS100 and XAUUSD.",
      },
      { property: "og:title", content: "ICT Companion — NAS100 & XAUUSD dashboard" },
      {
        property: "og:description",
        content:
          "Higher-timeframe ICT bias, 15-minute Power of Three phase, key levels and news mode.",
      },
    ],
  }),
  component: Dashboard,
});

const STORAGE_KEY = "ict-companion-url";
const DEFAULT_URL = "http://127.0.0.1:8000";

async function getJson<T>(base: string, path: string): Promise<T> {
  const res = await fetch(`${base.replace(/\/$/, "")}${path}`);
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return (await res.json()) as T;
}

function Dashboard() {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_URL);
  const [draft, setDraft] = useState(DEFAULT_URL);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_URL;
    setBaseUrl(saved);
    setDraft(saved);
    setReady(true);
  }, []);

  const bias = useQuery({
    queryKey: ["bias", baseUrl],
    queryFn: () => getJson<BiasResponse>(baseUrl, "/bias"),
    enabled: ready,
    refetchInterval: 30_000,
    retry: false,
  });

  const news = useQuery({
    queryKey: ["news", baseUrl],
    queryFn: () => getJson<NewsState>(baseUrl, "/news-mode"),
    enabled: ready,
    refetchInterval: 60_000,
    retry: false,
  });

  const live = !!bias.data;
  const data = bias.data ?? DEMO_BIAS;
  const newsState = news.data ?? DEMO_NEWS;
  const symbols = Object.values(data.symbols);

  const artefacts = [
    {
      title: "Liquidity vs FVG",
      summary: "How liquidity sweeps and fair value gaps behave as draw-on-liquidity zones.",
      href: "/01_liquidity_vs_fvg.png",
      type: "Diagram",
    },
    {
      title: "Power of Three",
      summary: "Accumulation, manipulation, and expansion phases in the 15-minute context.",
      href: "/02_power_of_three.png",
      type: "Diagram",
    },
    {
      title: "News spike example",
      summary: "A practical example of high-impact catalysts and news mode behaviour.",
      href: "/03_news_spike_example.png",
      type: "Chart",
    },
    {
      title: "Dollar / Gold inverse",
      summary: "Market relationship context between USD strength and XAUUSD pressure.",
      href: "/04_dollar_gold_inverse.png",
      type: "Reference",
    },
    {
      title: "Capital isolation",
      summary: "The concept of isolating capital direction and structural intent in execution.",
      href: "/05_capital_isolation.png",
      type: "Concept",
    },
    {
      title: "ICT companion prototype prompt",
      summary: "The core technical brief for the local Python companion service and API design.",
      href: "/Devin_Prompt_ICT_Companion_Prototype.md",
      type: "Markdown",
    },
    {
      title: "Meeting notes",
      summary: "Highlights from the Zoom session explaining liquidity, FVG, and execution context.",
      href: "/Zak%20-%20The%20Billionaire's%20Club%20Fx%20Zoom%20Meeting%202026-08-30-2026.md",
      type: "Notes",
    },
  ];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-xs">ICT Companion</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Higher-timeframe context
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Bias, Power of Three phase and key levels for NAS100 and XAUUSD. Your Expert
            Advisor stays in charge of execution.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${live ? "bg-bullish" : "bg-warning"}`}
            aria-hidden
          />
          <span className="label-xs">{live ? "Live" : "Sample data"}</span>
        </div>
      </header>

      <section className="panel mt-8 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-56 flex-1">
          <label htmlFor="service-url" className="label-xs">
            Service address on your PC
          </label>
          <input
            id="service-url"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm text-foreground outline-none focus:border-ring"
            placeholder={DEFAULT_URL}
          />
        </div>
        <button
          onClick={() => {
            localStorage.setItem(STORAGE_KEY, draft);
            setBaseUrl(draft);
          }}
          className="rounded-md bg-primary px-4 py-2 font-mono text-xs uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90"
        >
          Connect
        </button>
        <button
          onClick={() => {
            bias.refetch();
            news.refetch();
          }}
          className="rounded-md border border-border bg-secondary px-4 py-2 font-mono text-xs uppercase tracking-widest text-secondary-foreground transition-colors hover:bg-accent"
        >
          Refresh
        </button>
        <a
          href="/settings"
          className="rounded-md border border-border bg-secondary px-4 py-2 font-mono text-xs uppercase tracking-widest text-secondary-foreground transition-colors hover:bg-accent"
        >
          Settings
        </a>
        <a
          href="/news"
          className="rounded-md border border-border bg-secondary px-4 py-2 font-mono text-xs uppercase tracking-widest text-secondary-foreground transition-colors hover:bg-accent"
        >
          News
        </a>
      </section>

      {!live && ready && (
        <p className="mt-4 rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">
          Not connected yet, so the figures below are sample values. Start the companion
          service on your PC, then press Connect.
        </p>
      )}

      <section className="mt-6 panel flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <p className="label-xs">News mode</p>
          <p
            className={`mt-1 font-mono text-sm font-semibold ${
              newsState.news_mode ? "text-bearish" : "text-bullish"
            }`}
          >
            {newsState.news_mode ? "ON — stand aside" : "OFF — trading allowed"}
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {newsState.upcoming.slice(0, 3).map((event) => (
            <li key={event.name + event.time}>
              <p className="label-xs">{event.impact} impact</p>
              <p className="mt-0.5 text-sm">{event.name}</p>
              <p className="num text-xs text-muted-foreground">
                {new Date(event.time).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6 grid gap-6">
        {symbols.map((state) => (
          <a key={state.symbol} href={`/symbol/${state.symbol}`} className="block">
            <SymbolCard state={state} />
          </a>
        ))}
      </div>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="label-xs">Useful artefacts</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
              Research library
            </h2>
          </div>
          <a
            href="/research"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Open brief
          </a>
        </div>

        <div className="mt-5 space-y-3">
          {artefacts.map((artifact) => (
            <a
              key={artifact.title}
              href={artifact.href}
              target={artifact.href.startsWith("/") ? undefined : "_blank"}
              rel={artifact.href.startsWith("/") ? undefined : "noreferrer"}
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

      <footer className="mt-10 text-xs text-muted-foreground">
        Context only — no orders are placed from this page.
      </footer>
    </main>
  );
}
