import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calculator, ShieldCheck } from "lucide-react";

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
            <div
              className={`mt-4 flex gap-3 rounded-md border px-3 py-3 text-sm ${
                aggressive ? "border-bearish/40 bg-bearish/10" : "border-bullish/30 bg-bullish/10"
              }`}
            >
              <ShieldCheck className={`mt-0.5 size-4 shrink-0 ${aggressive ? "text-bearish" : "text-bullish"}`} />
              <p>
                {aggressive
                  ? "Risking more than 2% per trade. A short losing run will hurt the account badly."
                  : "Risk is within a sustainable range. Keep the same percentage on every trade."}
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

function Row({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="label-xs">{label}</span>
      <span className={`num text-sm ${emphasis ? "font-semibold text-primary" : ""}`}>{value}</span>
    </div>
  );
}
