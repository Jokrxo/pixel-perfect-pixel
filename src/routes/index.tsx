import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CircleAlert,
  RefreshCw,
  Server,
} from "lucide-react";

import { SymbolCard } from "@/components/ict/SymbolCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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

  const bullishCount = symbols.filter((symbol) => symbol.bias === "Bullish").length;
  const averageConfidence = symbols.reduce((sum, symbol) => sum + symbol.confidence, 0) / symbols.length;

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1500px]">
        <header className="console-enter flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-xs">Market intelligence / Overview</p>
            <h1 className="mt-2 font-mono text-2xl font-semibold sm:text-3xl">Higher-timeframe context</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Live ICT structure, Power of Three phase, and key levels for NAS100 and XAUUSD.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
            <span className={`size-2 rounded-full ${live ? "bg-bullish" : "bg-warning"}`} aria-hidden />
            <span className="font-mono text-[10px] uppercase text-muted-foreground">
              {live ? "Live feed" : "Sample feed"}
            </span>
          </div>
        </header>

        <section className="console-enter mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric icon={Server} label="Feed status" value={live ? "Connected" : "Offline"} tone={live ? "text-bullish" : "text-warning"} />
          <Metric icon={Activity} label="Bullish markets" value={`${bullishCount} / ${symbols.length}`} tone="text-bullish" />
          <Metric icon={CircleAlert} label="News mode" value={newsState.news_mode ? "Stand aside" : "Clear"} tone={newsState.news_mode ? "text-bearish" : "text-bullish"} />
          <Metric icon={CalendarClock} label="Average confidence" value={`${Math.round(averageConfidence * 100)}%`} tone="text-primary" />
        </section>

        <section className="console-section mt-3 grid gap-3 p-3 lg:grid-cols-[minmax(260px,1fr)_auto] lg:items-end">
          <div>
            <label htmlFor="service-url" className="label-xs">Local service address</label>
            <Input id="service-url" value={draft} onChange={(event) => setDraft(event.target.value)} className="mt-2 font-mono text-xs" placeholder={DEFAULT_URL} />
          </div>
          <div className="flex gap-2">
            <Button className="font-mono text-[10px] uppercase" onClick={() => { localStorage.setItem(STORAGE_KEY, draft); setBaseUrl(draft); }}>
              <Server /> Connect
            </Button>
            <Button variant="outline" size="icon" aria-label="Refresh market data" title="Refresh market data" onClick={() => { bias.refetch(); news.refetch(); }}>
              <RefreshCw />
            </Button>
          </div>
        </section>

        {!live && ready && (
          <div className="mt-3 flex gap-3 rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <p>Sample values are displayed. Start the companion service on your PC, then connect.</p>
          </div>
        )}

        <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(280px,0.8fr)]">
          <section className="console-section overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="label-xs">Market map</p>
                <h2 className="mt-1 font-mono text-sm font-semibold uppercase">Tracked instruments</h2>
              </div>
              <span className="font-mono text-[10px] text-muted-foreground">15M / HTF</span>
            </div>
            <div className="grid gap-3 p-3 lg:grid-cols-2">
              {symbols.map((state) => (
                <a key={state.symbol} href={`/symbol/${state.symbol}`} className="block min-w-0">
                  <SymbolCard state={state} />
                </a>
              ))}
            </div>
          </section>

          <aside className="grid content-start gap-3">
            <section className="console-section overflow-hidden">
              <div className="border-b border-border px-4 py-3">
                <p className="label-xs">Event risk</p>
                <h2 className="mt-1 font-mono text-sm font-semibold uppercase">News mode</h2>
              </div>
              <div className="p-4">
                <p className={`font-mono text-sm font-semibold ${newsState.news_mode ? "text-bearish" : "text-bullish"}`}>
                  {newsState.news_mode ? "ON — STAND ASIDE" : "OFF — CONDITIONS CLEAR"}
                </p>
                <ul className="mt-4 divide-y divide-border border-y border-border">
                  {newsState.upcoming.slice(0, 3).map((event) => (
                    <li key={event.name + event.time} className="py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium">{event.name}</p>
                        <span className="font-mono text-[9px] uppercase text-warning">{event.impact}</span>
                      </div>
                      <p className="num mt-1 text-[11px] text-muted-foreground">{new Date(event.time).toLocaleString()}</p>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="ghost" className="mt-3 w-full justify-between font-mono text-[10px] uppercase">
                  <a href="/news">Full event view <ArrowRight /></a>
                </Button>
              </div>
            </section>

            <section className="console-section overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <BookOpen className="size-4 text-primary" />
                <h2 className="font-mono text-sm font-semibold uppercase">Research desk</h2>
              </div>
              <div className="divide-y divide-border">
                {artefacts.slice(0, 4).map((artifact) => (
                  <a key={artifact.title} href={artifact.href} className="group block px-4 py-3 transition-colors hover:bg-secondary/50">
                    <p className="label-xs">{artifact.type}</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{artifact.title}</p>
                      <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </div>
                  </a>
                ))}
              </div>
              <Button asChild variant="ghost" className="w-full justify-between rounded-none border-t border-border font-mono text-[10px] uppercase">
                <a href="/research">Open library <ArrowRight /></a>
              </Button>
            </section>
          </aside>
        </div>

        <footer className="mt-4 border-t border-border py-4 font-mono text-[10px] uppercase text-muted-foreground">
          Context only — execution remains with your Expert Advisor.
        </footer>
      </div>
    </main>
  );
}

function Metric({ icon: Icon, label, value, tone }: { icon: typeof Activity; label: string; value: string; tone: string }) {
  return (
    <article className="console-section flex min-h-24 items-center justify-between gap-3 p-4">
      <div>
        <p className="label-xs">{label}</p>
        <p className={`mt-2 font-mono text-lg font-semibold ${tone}`}>{value}</p>
      </div>
      <span className="flex size-9 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground">
        <Icon className="size-4" />
      </span>
    </article>
  );
}
