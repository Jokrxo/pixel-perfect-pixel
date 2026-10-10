import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calculator, ShieldCheck } from "lucide-react";

import { RiskGuardSettings } from "@/components/RiskGuardSettings";
import { StreakStress } from "@/components/quant/StreakStress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/risk")({
  head: () => ({
    meta: [
      { title: "Risk planner — Billionaires Club FX" },
      {
        name: "description",
        content:
          "Work out lot size, stop loss distance, take profit targets and reward-to-risk before you place a trade.",
      },
      { property: "og:title", content: "Risk planner — Billionaires Club FX" },
      {
        property: "og:description",
        content: "Lot size, stop distance, take profit and reward-to-risk in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RiskPage,
});

const CONTRACTS: Record<string, { label: string; valuePerPoint: number; step: number }> = {
  XAUUSD: { label: "Gold (XAUUSD)", valuePerPoint: 100, step: 0.1 },
  NAS100: { label: "Nasdaq 100 (NAS100)", valuePerPoint: 1, step: 1 },
  FXMAJOR: { label: "FX major (EURUSD, GBPUSD…)", valuePerPoint: 100000, step: 0.0001 },
};

function RiskPage() {
  const [instrument, setInstrument] = useState("XAUUSD");
  const [balance, setBalance] = useState("10000");
  const [riskPct, setRiskPct] = useState("1");
  const [entry, setEntry] = useState("3610");
  const [stop, setStop] = useState("3598");
  const [rr, setRr] = useState("2");
  const [side, setSide] = useState<"Buy" | "Sell">("Buy");

  const result = useMemo(() => {
    const contract = CONTRACTS[instrument]!;
    const bal = Number(balance) || 0;
    const risk = (Number(riskPct) || 0) / 100;
    const entryPrice = Number(entry) || 0;
    const stopPrice = Number(stop) || 0;
    const reward = Number(rr) || 0;

    const riskAmount = bal * risk;
    const stopDistance = Math.abs(entryPrice - stopPrice);
    const perLotRisk = stopDistance * contract.valuePerPoint;
    const lots = perLotRisk > 0 ? riskAmount / perLotRisk : 0;
    const target =
      side === "Buy" ? entryPrice + stopDistance * reward : entryPrice - stopDistance * reward;
    const notional = entryPrice * contract.valuePerPoint * lots;

    return {
      riskAmount,
      stopDistance,
      lots,
      target,
      reward: riskAmount * reward,
      notional,
      leverage: bal > 0 ? notional / bal : 0,
    };
  }, [instrument, balance, riskPct, entry, stop, rr, side]);

  const aggressive = Number(riskPct) > 2;

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1100px]">
        <header className="console-enter flex items-start gap-3 border-b border-border pb-5">
          <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <Calculator className="size-5" />
          </span>
          <div>
            <p className="label-xs">Risk management</p>
            <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">Position planner</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Size the trade before you place it: lot size from your risk budget, plus the matching target.
            </p>
          </div>
        </header>
        <RiskGuardSettings />

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <section className="console-section p-4">
            <p className="label-xs">Your inputs</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label className="label-xs">Instrument</Label>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs"
                  value={instrument}
                  onChange={(event) => setInstrument(event.target.value)}
                >
                  {Object.entries(CONTRACTS).map(([key, value]) => (
                    <option key={key} value={key}>{value.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label className="label-xs">Direction</Label>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs"
                  value={side}
                  onChange={(event) => setSide(event.target.value as "Buy" | "Sell")}
                >
                  <option>Buy</option>
                  <option>Sell</option>
                </select>
              </div>
              <NumField label="Account balance" value={balance} onChange={setBalance} />
              <NumField label="Risk per trade (%)" value={riskPct} onChange={setRiskPct} />
              <NumField label="Reward-to-risk target" value={rr} onChange={setRr} />
              <NumField label="Entry price" value={entry} onChange={setEntry} />
              <NumField label="Stop loss price" value={stop} onChange={setStop} />
            </div>
          </section>

          <section className="console-section p-4">
            <p className="label-xs">Plan</p>
            <div className="mt-3 divide-y divide-border">
              <Row label="Risk budget" value={result.riskAmount.toFixed(2)} />
              <Row label="Stop distance" value={result.stopDistance.toFixed(2)} />
              <Row label="Suggested lot size" value={result.lots.toFixed(2)} emphasis />
              <Row label="Take profit price" value={result.target.toFixed(2)} emphasis />
              <Row label="Reward at target" value={result.reward.toFixed(2)} />
              <Row label="Position value" value={result.notional.toFixed(2)} />
              <Row label="Effective leverage" value={`${result.leverage.toFixed(1)}×`} />
            </div>
            <div className="mt-4 rounded-md border border-border bg-secondary/40 p-3">
              <p className="label-xs">Checks from your e-books</p>
              <ul className="mt-2 grid gap-2">
                <Check
                  ok={!aggressive}
                  text={
                    aggressive
                      ? "Risk above 2% of the account — the tutorial says never go past 2%."
                      : "Risk stays within the 1–2% limit from the Forex tutorial."
                  }
                />
                <Check
                  ok={Number(rr) >= 2}
                  text={
                    Number(rr) >= 2
                      ? "Reward is at least twice the risk, as the Candlestick Bible requires."
                      : "Reward is under 2× the risk — the Candlestick Bible says skip the trade."
                  }
                />
                <Check
                  ok={result.stopDistance > 0}
                  text={
                    result.stopDistance > 0
                      ? "Stop loss is set away from entry, so the lot size is real."
                      : "Set a stop loss price away from entry before sizing."
                  }
                />
              </ul>
            </div>
            <div className="mt-4 rounded-md border border-border bg-secondary/40 p-3">
              <p className="label-xs">Size for the path · 12 losses in a row</p>
              <div className="mt-2">
                <StreakStress riskPct={Number(riskPct) || 0} losses={12} capital={Number(balance) || 10000} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                From the{" "}
                <Link to="/quant-guide" className="text-primary underline underline-offset-2">
                  Quant guide
                </Link>
                : being right and liquidated pays the same as being wrong.
              </p>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Figures assume a standard contract for the instrument you picked. Always confirm the exact
              contract size with your broker before placing the order.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

function NumField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label className="label-xs">{label}</Label>
      <Input
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="font-mono text-xs"
      />
    </div>
  );
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <ShieldCheck className={`mt-0.5 size-4 shrink-0 ${ok ? "text-bullish" : "text-bearish"}`} />
      <span className={ok ? "" : "text-bearish"}>{text}</span>
    </li>
  );
}

function Row({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="label-xs">{label}</span>
      <span className={`num text-sm ${emphasis ? "font-semibold text-primary" : ""}`}>{value}</span>
    </div>
  );
}
