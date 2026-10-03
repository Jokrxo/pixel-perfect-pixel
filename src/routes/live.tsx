import { createFileRoute, Link } from "@tanstack/react-router";

import { TradingViewWidget } from "@/components/market/TradingViewWidget";
import { SignalsPanel } from "@/components/market/SignalsPanel";
import { MARKET_SYMBOLS, WATCHLIST } from "@/lib/market-symbols";

export const Route = createFileRoute("/live")({
  head: () => ({
    meta: [
      { title: "Live markets — NAS100, XAUUSD and majors" },
      {
        name: "description",
        content:
          "Live TradingView charts, technical ratings and price tape for NAS100, XAUUSD and the major FX pairs, alongside your ICT context and playbook.",
      },
      { property: "og:title", content: "Live markets — NAS100, XAUUSD and majors" },
      {
        property: "og:description",
        content:
          "Streaming charts and technical ratings for NAS100, XAUUSD and the major pairs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LiveMarkets,
});

const CHART_BASE = {
  interval: "15",
  timezone: "Etc/UTC",
  theme: "dark",
  style: "1",
  locale: "en",
  backgroundColor: "rgba(9, 12, 18, 1)",
  gridColor: "rgba(255, 255, 255, 0.06)",
  hide_side_toolbar: false,
  allow_symbol_change: false,
  withdateranges: true,
  details: false,
  autosize: true,
  studies: ["STD;EMA", "STD;RSI"],
} as const;

function LiveMarkets() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-xs">Live markets</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Streaming price and ratings</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Prices, charts and technical ratings stream straight from TradingView. Use them to read
            the market, then confirm the setup on the playbook and size it on the risk planner
            before you place anything with your broker.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/playbook"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Playbook
          </Link>
          <Link
            to="/risk"
            className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-primary transition-colors hover:bg-primary/20"
          >
            Size a trade
          </Link>
        </div>
      </header>

      <section className="panel mt-6 overflow-hidden">
        <TradingViewWidget
          widget="ticker-tape"
          height={78}
          config={{
            symbols: WATCHLIST.map((item) => ({ proName: item.tv, title: item.label })),
            showSymbolLogo: true,
            isTransparent: true,
            displayMode: "adaptive",
            colorTheme: "dark",
            locale: "en",
          }}
        />
      </section>

      <SignalsPanel />

      {MARKET_SYMBOLS.map((item) => (
        <section key={item.id} className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-mono text-sm uppercase tracking-[0.2em] text-primary">
                {item.label}
              </h2>
              <p className="mt-1 max-w-xl text-xs text-muted-foreground">{item.description}</p>
            </div>
            <Link
              to="/symbol/$symbol"
              params={{ symbol: item.id }}
              className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
            >
              ICT context
            </Link>
          </div>

          <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="panel overflow-hidden p-0">
              <TradingViewWidget
                widget="advanced-chart"
                height={460}
                config={{ ...CHART_BASE, symbol: item.tv }}
              />
            </div>
            <div className="panel overflow-hidden p-0">
              <TradingViewWidget
                widget="technical-analysis"
                height={460}
                config={{
                  interval: "15m",
                  symbol: item.id === "NAS100" ? "NASDAQ:NDX" : item.tv,
                  showIntervalTabs: true,
                  displayMode: "single",
                  colorTheme: "dark",
                  isTransparent: true,
                  locale: "en",
                }}
              />
            </div>
          </div>
        </section>
      ))}

      <section className="mt-8">
        <h2 className="font-mono text-sm uppercase tracking-[0.2em] text-primary">
          Currency strength map
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Which currencies are being bought and sold right now — useful for checking that gold and
          the index agree with the dollar.
        </p>
        <div className="panel mt-3 overflow-hidden p-0">
          <TradingViewWidget
            widget="forex-heat-map"
            height={420}
            config={{
              width: "100%",
              height: 420,
              currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD", "NZD"],
              isTransparent: true,
              colorTheme: "dark",
              locale: "en",
            }}
          />
        </div>
      </section>

      <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        Prices are indicative and supplied by TradingView. Your broker's quotes will differ slightly.
      </p>
    </main>
  );
}
