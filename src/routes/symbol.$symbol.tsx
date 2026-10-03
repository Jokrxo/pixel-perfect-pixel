import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { SymbolCard } from "@/components/ict/SymbolCard";
import { TradingViewWidget } from "@/components/market/TradingViewWidget";
import { tvTicker } from "@/lib/market-symbols";
import { DEMO_BIAS, type BiasResponse } from "@/lib/ict-types";

const STORAGE_KEY = "ict-companion-url";
const DEFAULT_URL = "http://127.0.0.1:8000";

async function getJson<T>(base: string, path: string): Promise<T> {
  const res = await fetch(`${base.replace(/\/$/, "")}${path}`);
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return (await res.json()) as T;
}

export const Route = createFileRoute("/symbol/$symbol")({
  component: SymbolPage,
  head: () => ({
    meta: [
      { title: "ICT Companion — Symbol detail" },
      {
        name: "description",
        content: "Deep dive into a single symbol bias, phase, levels, and confluence context.",
      },
      { property: "og:title", content: "ICT Companion — Symbol detail" },
      { property: "og:description", content: "Review market bias, Power of Three phase, levels, and confluence for one symbol." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function SymbolPage() {
  const { symbol } = Route.useParams();
  const baseUrl = useMemo(() => localStorage.getItem(STORAGE_KEY) ?? DEFAULT_URL, []);

  const data = useQuery({
    queryKey: ["bias", baseUrl],
    queryFn: () => getJson<BiasResponse>(baseUrl, "/bias"),
    enabled: typeof window !== "undefined",
    retry: false,
    refetchInterval: 30_000,
  });

  const resolved = data.data ?? DEMO_BIAS;
  const state = resolved.symbols[symbol];

  if (!state) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="label-xs">Symbol</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Not found</h1>
          </div>
          <Link
            to="/"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Dashboard
          </Link>
        </header>

        <section className="panel mt-8 p-5 sm:p-6">
          <p className="text-sm text-muted-foreground">
            No data is currently available for this symbol: {symbol}.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label-xs">Symbol detail</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{state.symbol}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Dashboard
          </Link>
          <Link
            to="/settings"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Settings
          </Link>
        </div>
      </header>

      <div className="panel mt-6 overflow-hidden p-0">
        <TradingViewWidget
          widget="advanced-chart"
          height={440}
          config={{
            symbol: tvTicker(state.symbol),
            interval: "15",
            timezone: "Etc/UTC",
            theme: "dark",
            style: "1",
            locale: "en",
            allow_symbol_change: false,
            autosize: true,
          }}
        />
      </div>

      <div className="mt-6">
        <SymbolCard state={state} />
      </div>
    </main>
  );
}
