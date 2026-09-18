import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { DEMO_NEWS, type NewsState } from "@/lib/ict-types";

const STORAGE_KEY = "ict-companion-url";
const DEFAULT_URL = "http://127.0.0.1:8000";

async function getJson<T>(base: string, path: string): Promise<T> {
  const res = await fetch(`${base.replace(/\/$/, "")}${path}`);
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return (await res.json()) as T;
}

export const Route = createFileRoute("/news")({
  component: NewsPage,
  head: () => ({
    meta: [
      { title: "ICT Companion — News mode" },
      {
        name: "description",
        content: "Track the next high-impact events and news-mode status for the ICT companion dashboard.",
      },
      { property: "og:title", content: "ICT Companion — News mode" },
      { property: "og:description", content: "Track high-impact events and the current ICT news-mode status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function NewsPage() {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_URL);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_URL;
    setBaseUrl(saved);
    setReady(true);
  }, []);

  const news = useQuery({
    queryKey: ["news", baseUrl],
    queryFn: () => getJson<NewsState>(baseUrl, "/news-mode"),
    enabled: ready,
    refetchInterval: 60_000,
    retry: false,
  });

  const data = news.data ?? DEMO_NEWS;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label-xs">News</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">News mode overview</h1>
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

      <section className="panel mt-8 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="label-xs">Status</p>
            <p
              className={`mt-2 font-mono text-sm font-semibold ${
                data.news_mode ? "text-bearish" : "text-bullish"
              }`}
            >
              {data.news_mode ? "ON — stand aside" : "OFF — trading allowed"}
            </p>
          </div>
          <div className="text-right">
            <p className="label-xs">Window</p>
            <p className="mt-2 num text-sm text-muted-foreground">{data.window_minutes} min</p>
          </div>
        </div>
      </section>

      <section className="mt-8 panel p-5 sm:p-6">
        <p className="label-xs">Upcoming events</p>
        <div className="mt-4 space-y-3">
          {data.upcoming.map((event) => (
            <div
              key={`${event.name}-${event.time}`}
              className="flex flex-col gap-2 rounded-md border border-border bg-secondary/30 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {event.impact} impact
                </p>
                <p className="mt-1 text-base font-medium text-foreground">{event.name}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="num text-sm text-muted-foreground">
                  {new Date(event.time).toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {event.minutes_away} minutes away
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
