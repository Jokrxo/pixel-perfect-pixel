import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Eye,
  MinusCircle,
  RefreshCw,
  ShieldAlert,
  Radar,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DecisionCard } from "@/components/desk/DecisionCard";
import { decisionStyle } from "@/components/desk/decision-style";
import { NumField } from "@/components/quant/fields";
import { DESK_AGENTS, PIPELINE } from "@/lib/desk-agents";
import { getDeskSnapshot } from "@/lib/desk.functions";
import {
  appendLog,
  clearLog,
  DEFAULT_SETTINGS,
  lastDecisions,
  loadLog,
  loadSettings,
  notifyBrowser,
  saveSettings,
  type DeskSettings,
  type LogEntry,
} from "@/lib/desk-store";
import type { NewsState } from "@/lib/ict-types";
import {
  evaluateGate,
  type AccountContext,
  type CheckStatus,
  type Decision,
  type GateResult,
} from "@/lib/risk-gate";
import { useRiskGuard } from "@/lib/risk-guard";

export const Route = createFileRoute("/_authenticated/desk")({
  head: () => ({
    meta: [
      { title: "Trading desk — Billionaires Club FX" },
      {
        name: "description",
        content:
          "Scan, plan, risk-check and monitor NAS100 and XAUUSD. A deterministic Risk Manager gates every AI trade plan into approved, watchlist or rejected.",
      },
      { property: "og:title", content: "Trading desk — Billionaires Club FX" },
      {
        property: "og:description",
        content: "AI trade plans, gated by fixed risk rules. You stay in charge of execution.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeskPage,
});

const WATCH_MS = 5 * 60_000;
const NEWS_URL_KEY = "ict-companion-url";
const NEWS_DEFAULT = "http://127.0.0.1:8000";

async function fetchNews(): Promise<NewsState> {
  const base = (window.localStorage.getItem(NEWS_URL_KEY) ?? NEWS_DEFAULT).replace(/\/$/, "");
  const res = await fetch(`${base}/news-mode`);
  if (!res.ok) throw new Error(`news-mode returned ${res.status}`);
  return (await res.json()) as NewsState;
}

function Pipeline({ active }: { active: Record<string, "done" | "idle" | "blocked"> }) {
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {PIPELINE.map((stage, index) => {
        const state = active[stage.id] ?? "idle";
        return (
          <li
            key={stage.id}
            className={`rounded-md border px-3 py-2 ${
              state === "done"
                ? "border-primary/40 bg-primary/10"
                : state === "blocked"
                  ? "border-warning/40 bg-warning/10"
                  : "border-border bg-secondary/40"
            }`}
          >
            <p className="num text-[10px] text-muted-foreground">{index + 1}</p>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.15em]">
              {stage.label}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{stage.sub}</p>
          </li>
        );
      })}
    </ol>
  );
}

function DeskPage() {
  const guard = useRiskGuard();
  const [settings, setSettings] = useState<DeskSettings>(DEFAULT_SETTINGS);
  const [fields, setFields] = useState<Record<keyof DeskSettings, string>>(
    () =>
      Object.fromEntries(
        Object.entries(DEFAULT_SETTINGS).map(([k, v]) => [k, String(v)]),
      ) as Record<keyof DeskSettings, string>,
  );
  const [watching, setWatching] = useState(false);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [notifyState, setNotifyState] = useState<string>("default");
  const hydrated = useRef(false);

  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setFields(
      Object.fromEntries(Object.entries(loaded).map(([k, v]) => [k, String(v)])) as Record<
        keyof DeskSettings,
        string
      >,
    );
    setLog(loadLog());
    if (typeof Notification !== "undefined") setNotifyState(Notification.permission);
    hydrated.current = true;
  }, []);

  const updateField = (key: keyof DeskSettings, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    const parsed = Number(value);
    if (value.trim() !== "" && Number.isFinite(parsed) && parsed >= 0) {
      const next = { ...settings, [key]: parsed };
      setSettings(next);
      if (hydrated.current) saveSettings(next);
    }
  };

  const snapshot = useMutation({ mutationFn: () => getDeskSnapshot() });
  const run = snapshot.mutate;

  // First scan on open, then every 5 minutes while watching.
  useEffect(() => {
    run();
  }, [run]);
  useEffect(() => {
    if (!watching) return;
    const timer = window.setInterval(() => run(), WATCH_MS);
    return () => window.clearInterval(timer);
  }, [watching, run]);

  const news = useQuery({
    queryKey: ["desk-news"],
    queryFn: fetchNews,
    retry: false,
    refetchInterval: 60_000,
  });

  const account: AccountContext = useMemo(
    () => ({
      ...settings,
      lossToday: Math.max(0, -guard.pnlToday),
      maxDailyLoss: guard.limits.max_daily_loss,
      guardLocked: guard.locked,
      guardReason: guard.reason,
    }),
    [settings, guard.pnlToday, guard.limits.max_daily_loss, guard.locked, guard.reason],
  );

  const data = snapshot.data;
  const results = useMemo(() => {
    if (!data?.signals.available) return [];
    return data.signals.signals.map((signal) => {
      const plan = data.analyst.plans.find((p) => p.symbol === signal.symbol) ?? null;
      const gate = evaluateGate({
        signal,
        plan: plan
          ? { verdict: plan.verdict, entry: plan.entry, stop: plan.stop, target: plan.target }
          : null,
        account,
        news: {
          known: news.isSuccess,
          newsMode: news.data?.news_mode ?? false,
          trigger: news.data?.triggered_by?.name ?? null,
        },
        now: Date.parse(data.generatedAt),
      });
      return { signal, plan, gate };
    });
  }, [data, account, news.isSuccess, news.data]);

  // Boss: log every change of decision and alert on transitions.
  const signature = results.map((r) => `${r.signal.symbol}:${r.gate.decision}`).join("|");
  useEffect(() => {
    if (!results.length) return;
    const previous = lastDecisions(loadLog());
    const entries: LogEntry[] = [];
    for (const { signal, gate } of results) {
      const before = previous[signal.symbol] ?? null;
      if (before === gate.decision) continue;
      const blocker =
        gate.checks.find((c) => c.status === "fail") ??
        gate.checks.find((c) => c.status === "warn");
      const note =
        gate.decision === "approved"
          ? "All gate checks passed."
          : blocker
            ? `${blocker.label}: ${blocker.detail}`
            : "Setup not actionable.";
      entries.push({
        at: new Date().toISOString(),
        symbol: signal.symbol,
        from: before,
        to: gate.decision,
        note,
      });

      if (gate.decision === "approved") {
        toast.success(`${signal.symbol} approved`, {
          description:
            "A setup passed every risk check. Review the plan and confirm on your chart.",
        });
        notifyBrowser(`${signal.symbol} approved`, "A setup passed every risk check.");
      } else if (before === "approved") {
        toast.warning(`${signal.symbol} no longer approved`, { description: note });
        notifyBrowser(`${signal.symbol} no longer approved`, note);
      }
    }
    if (entries.length) setLog(appendLog(entries));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const stages = useMemo(() => {
    const out: Record<string, "done" | "idle" | "blocked"> = {};
    if (data) out["scan"] = data.signals.available ? "done" : "blocked";
    if (data?.signals.available) out["signals"] = "done";
    if (data?.analyst.available) out["plan"] = "done";
    else if (data) out["plan"] = "blocked";
    if (results.length) out["risk"] = "done";
    if (watching) out["monitor"] = "done";
    if (results.length) out["decision"] = "done";
    return out;
  }, [data, results.length, watching]);

  const enableNotifications = async () => {
    if (typeof Notification === "undefined") return;
    setNotifyState(await Notification.requestPermission());
  };

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1300px]">
        <header className="console-enter flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
              <Radar className="size-5" />
            </span>
            <div>
              <p className="label-xs">Scan → Signals → Plan → Risk → Monitor → Decision</p>
              <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Trading desk</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                The AI writes the plan; a fixed-rule Risk Manager decides whether it moves forward.
                Nothing here places a trade — you confirm on your chart.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={watching ? "default" : "outline"}
              className="font-mono text-[11px] uppercase"
              onClick={() => setWatching((value) => !value)}
            >
              <Eye />
              {watching ? "Watching · every 5 min" : "Start watching"}
            </Button>
            <Button
              variant="outline"
              className="font-mono text-[11px] uppercase"
              disabled={snapshot.isPending}
              onClick={() => run()}
            >
              <RefreshCw className={snapshot.isPending ? "animate-spin" : undefined} />
              {snapshot.isPending ? "Scanning…" : "Scan now"}
            </Button>
          </div>
        </header>

        <section className="mt-4">
          <Pipeline active={stages} />
        </section>

        {guard.locked && (
          <section className="console-section mt-4 flex items-start gap-3 border-bearish/40 p-4">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-bearish" />
            <p className="text-sm">
              {guard.reason} The Risk Manager will reject every setup until the guard clears.
            </p>
          </section>
        )}

        {snapshot.isError && (
          <section className="console-section mt-4 flex items-start gap-3 p-4">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">
              The scan could not complete. Check that you are signed in and try again.
            </p>
          </section>
        )}

        {data && !data.signals.available && (
          <section className="console-section mt-4 flex items-start gap-3 p-4">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">{data.signals.reason}</p>
          </section>
        )}

        {data?.signals.available && !data.analyst.available && (
          <section className="console-section mt-4 flex items-start gap-3 p-4">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">
              AI plans are unavailable this pass ({data.analyst.reason}). The Risk Manager is
              judging the computed signals on their own.
            </p>
          </section>
        )}

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.8fr)]">
          <div className="grid gap-3">
            {snapshot.isPending && !data && (
              <section className="console-section p-6 text-sm text-muted-foreground">
                Scanning the markets…
              </section>
            )}

            {results.map(({ signal, plan, gate }) => (
              <DecisionCard
                key={signal.symbol}
                symbol={signal.symbol}
                label={signal.label}
                gate={gate}
                signal={signal}
                plan={plan}
              />
            ))}

            {data && (
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Scanned {new Date(data.generatedAt).toLocaleTimeString()} ·{" "}
                {news.isSuccess
                  ? "news service connected"
                  : "news service not reachable — check the calendar yourself"}
              </p>
            )}

            <section className="console-section p-4">
              <p className="label-xs">Decision log</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <h2 className="font-mono text-base font-semibold">What changed, and why</h2>
                {log.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="font-mono text-[10px] uppercase"
                    onClick={() => {
                      clearLog();
                      setLog([]);
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
              {log.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No decisions logged yet. Entries appear when a verdict changes.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {log.map((entry) => (
                    <li
                      key={`${entry.at}-${entry.symbol}`}
                      className="grid gap-1 py-3 text-sm sm:grid-cols-[9rem_6rem_1fr]"
                    >
                      <span className="num text-[11px] text-muted-foreground">
                        {new Date(entry.at).toLocaleString()}
                      </span>
                      <span className="font-mono text-xs">{entry.symbol}</span>
                      <span>
                        <span className="font-medium">
                          {entry.from ? `${decisionStyle[entry.from].label} → ` : ""}
                          {decisionStyle[entry.to].label}
                        </span>
                        <span className="block text-xs text-muted-foreground">{entry.note}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-muted-foreground">Stored in this browser only.</p>
            </section>
          </div>

          <aside className="grid h-fit gap-3">
            <section className="console-section p-4">
              <p className="label-xs">Account context</p>
              <h2 className="mt-1 font-mono text-base font-semibold">
                What the Risk Manager checks against
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <NumField
                  label="Balance"
                  value={fields.balance}
                  onChange={(v) => updateField("balance", v)}
                />
                <NumField
                  label="Risk per trade (%)"
                  value={fields.riskPct}
                  onChange={(v) => updateField("riskPct", v)}
                  hint="1% guideline, 2% hard cap"
                />
                <NumField
                  label="Open risk now (%)"
                  value={fields.openRiskPct}
                  onChange={(v) => updateField("openRiskPct", v)}
                  hint="Risk in trades already open"
                />
                <NumField
                  label="Max open risk (%)"
                  value={fields.maxOpenRiskPct}
                  onChange={(v) => updateField("maxOpenRiskPct", v)}
                />
                <NumField
                  label="Drawdown now (%)"
                  value={fields.drawdownPct}
                  onChange={(v) => updateField("drawdownPct", v)}
                  hint="From your equity peak"
                />
                <NumField
                  label="Drawdown limit (%)"
                  value={fields.maxDrawdownPct}
                  onChange={(v) => updateField("maxDrawdownPct", v)}
                />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Daily loss and trade limits come from your risk guard; today&apos;s loss comes from
                the journal. These numbers stay in this browser.
              </p>
            </section>

            <section className="console-section p-4">
              <p className="label-xs">Alerts</p>
              <div className="mt-2 flex items-start gap-3 text-sm">
                {notifyState === "granted" ? (
                  <Bell className="mt-0.5 size-4 shrink-0 text-bullish" />
                ) : (
                  <BellOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <p className="text-muted-foreground">
                  While this page is open and watching, you get an in-app alert when a market
                  becomes Approved or stops being Approved.
                </p>
              </div>
              {notifyState !== "granted" &&
                notifyState !== "denied" &&
                notifyState !== "unsupported" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 font-mono text-[10px] uppercase"
                    onClick={enableNotifications}
                  >
                    Enable browser notifications
                  </Button>
                )}
              {notifyState === "denied" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Browser notifications are blocked for this site.
                </p>
              )}
              <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                Scanning runs while this page is open — it is not a background service.
                Round-the-clock alerts need a scheduled job and a delivery channel such as Telegram,
                which are not set up.
              </p>
            </section>
          </aside>
        </div>

        <section className="console-section mt-4 p-4">
          <p className="label-xs">The desk</p>
          <h2 className="mt-1 font-mono text-lg font-semibold">
            Six roles, and what actually runs each one
          </h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {DESK_AGENTS.map((agent) => (
              <li key={agent.id} className="rounded-md border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-sm font-semibold">{agent.name}</p>
                  <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                    {agent.kind === "rules"
                      ? "Fixed rules"
                      : agent.kind === "ai"
                        ? "AI"
                        : agent.kind === "offline"
                          ? "Offline"
                          : "You"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-primary">{agent.role}</p>
                <p className="mt-2 text-xs text-muted-foreground">{agent.how}</p>
                {agent.link && (
                  <Link
                    to={agent.link.to}
                    className="mt-2 inline-block text-xs text-primary underline underline-offset-2"
                  >
                    {agent.link.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-4 max-w-3xl text-xs text-muted-foreground">
          Educational context, not financial advice. Trading carries a risk of loss. The desk reads
          data, applies fixed rules and explains its reasoning; it does not place orders or
          guarantee outcomes.
        </p>
      </div>
    </main>
  );
}
