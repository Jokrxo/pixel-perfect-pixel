import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RiskGuardBanner } from "@/components/RiskGuardBanner";
import { insertTrade } from "@/lib/journal";
import { SETUPS } from "@/lib/playbook";
import { useRiskGuard } from "@/lib/risk-guard";

export const Route = createFileRoute("/_authenticated/checklist")({
  head: () => ({
    meta: [
      { title: "Pre-trade checklist — Billionaires Club FX" },
      { name: "description", content: "One check before every entry: playbook setup, risk rules, news and daily limits — then log it." },
      { property: "og:title", content: "Pre-trade checklist — Billionaires Club FX" },
      { property: "og:description", content: "Confirm every rule before you click buy or sell." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChecklistPage,
});

function n(v: string) {
  const x = Number(v);
  return v.trim() === "" || Number.isNaN(x) ? null : x;
}

function ChecklistPage() {
  const qc = useQueryClient();
  const guard = useRiskGuard();
  const [setupId, setSetupId] = useState(SETUPS[0]!.id);
  const setup = SETUPS.find((s) => s.id === setupId)!;
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [newsClear, setNewsClear] = useState(false);
  const [f, setF] = useState({ pair: "XAUUSD", side: "Buy", entry: "", stop: "", target: "", balance: "", riskPct: "1", lots: "" });

  const calc = useMemo(() => {
    const entry = n(f.entry);
    const stop = n(f.stop);
    const target = n(f.target);
    const risk = n(f.riskPct);
    const dirOk =
      entry !== null && stop !== null && target !== null &&
      (f.side === "Buy" ? stop < entry && target > entry : stop > entry && target < entry);
    const rr = dirOk ? Math.abs(target! - entry!) / Math.abs(entry! - stop!) : null;
    return { dirOk, rr, risk };
  }, [f]);

  const allConditions = setup.conditions.every((c) => ticked[`${setupId}:${c}`]);
  const checks = [
    { label: `All ${setup.conditions.length} "${setup.name}" conditions ticked`, ok: allConditions },
    { label: "Stop loss and target set on the correct side of entry", ok: calc.dirOk },
    { label: "Reward-to-risk at least 2 : 1", ok: calc.rr !== null && calc.rr >= 2 },
    { label: "Risk no more than 2% of the account (1% preferred)", ok: calc.risk !== null && calc.risk > 0 && calc.risk <= 2 },
    { label: "No high-impact news in the next 30 minutes", ok: newsClear },
    { label: "Daily risk guard not tripped", ok: !guard.locked },
  ];
  const pass = checks.every((c) => c.ok);

  const log = useMutation({
    mutationFn: () =>
      insertTrade({
        trade_date: new Date().toLocaleDateString("en-CA"),
        trade_time: new Date().toTimeString().slice(0, 5),
        pair: f.pair.toUpperCase(),
        side: f.side,
        lots: n(f.lots),
        entry_price: n(f.entry),
        stop_loss: n(f.stop),
        take_profit: n(f.target),
        account_balance: n(f.balance),
        setup: setup.name,
        target_stop_note: calc.rr ? `${calc.rr.toFixed(2)}R planned` : null,
        checklist: { checks: checks.map((c) => ({ label: c.label, ok: c.ok })), riskPct: calc.risk },
      }),
    onSuccess: () => {
      toast.success("Trade logged to your journal — add the exit and net gain when it closes.");
      qc.invalidateQueries();
      setTicked({});
      setNewsClear(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save."),
  });

  const field = (k: keyof typeof f, label: string, ph?: string) => (
    <div className="grid gap-2">
      <Label className="label-xs">{label}</Label>
      <Input value={f[k]} placeholder={ph} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="font-mono text-xs" />
    </div>
  );

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1100px]">
        <header className="console-enter flex items-start gap-3 border-b border-border pb-5">
          <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <ClipboardCheck className="size-5" />
          </span>
          <div>
            <p className="label-xs">Before you enter</p>
            <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Pre-trade checklist</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Your playbook, risk rules, news and daily limits in one pass. The trade can only be logged once every line is green.
            </p>
          </div>
        </header>
        <RiskGuardBanner />

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="console-section p-4">
            <p className="label-xs">1 · Setup</p>
            <select
              className="mt-2 h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
              value={setupId}
              onChange={(e) => setSetupId(e.target.value)}
            >
              {SETUPS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <ul className="mt-3 grid gap-2">
              {setup.conditions.map((c) => {
                const key = `${setupId}:${c}`;
                return (
                  <li key={key}>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1 accent-primary" checked={!!ticked[key]} onChange={(e) => setTicked({ ...ticked, [key]: e.target.checked })} />
                      {c}
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="label-xs mt-4">2 · News</p>
            <label className="mt-2 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 accent-primary" checked={newsClear} onChange={(e) => setNewsClear(e.target.checked)} />
              <span>
                I checked the calendar — no high-impact news in the next 30 minutes (<Link to="/news" className="text-primary underline">News mode</Link>)
              </span>
            </label>
          </section>

          <section className="console-section p-4">
            <p className="label-xs">3 · Levels &amp; risk</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {field("pair", "Pair", "XAUUSD")}
              <div className="grid gap-2">
                <Label className="label-xs">Side</Label>
                <select className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs" value={f.side} onChange={(e) => setF({ ...f, side: e.target.value })}>
                  <option>Buy</option>
                  <option>Sell</option>
                </select>
              </div>
              {field("entry", "Entry")}
              {field("stop", "Stop loss")}
              {field("target", "Take profit")}
              {field("riskPct", "Risk % of account")}
              {field("balance", "Account balance")}
              {field("lots", "Lots (from risk planner)")}
            </div>
            <p className="mt-3 font-mono text-xs text-muted-foreground">
              Reward-to-risk: <span className="text-foreground">{calc.rr ? `${calc.rr.toFixed(2)} : 1` : "—"}</span> ·{" "}
              <Link to="/risk" className="text-primary underline">Work out lot size</Link>
            </p>
          </section>
        </div>

        <section className="console-section mt-4 p-4">
          <p className="label-xs">Verdict</p>
          <ul className="mt-2 grid gap-1.5">
            {checks.map((c) => (
              <li key={c.label} className={`flex items-center gap-2 text-sm ${c.ok ? "text-primary" : "text-destructive"}`}>
                <span className="font-mono">{c.ok ? "✓" : "✗"}</span>
                <span className={c.ok ? "text-foreground" : ""}>{c.label}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={!pass || log.isPending}
            onClick={() => log.mutate()}
            className="mt-4 rounded-md bg-primary px-4 py-2 font-mono text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pass ? (log.isPending ? "Logging…" : "All clear — log to journal") : "Not cleared — skip this trade"}
          </button>
        </section>
      </div>
    </main>
  );
}
