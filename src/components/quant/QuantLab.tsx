import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";

import { NumField, ResultRow, Verdict } from "@/components/quant/fields";
import { StreakStress } from "@/components/quant/StreakStress";
import { deflatedSharpe, healthCheck, positionSize } from "@/lib/quant-math";

const n = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

function DeflatedSharpeTool() {
  const [sharpe, setSharpe] = useState("1.8");
  const [trials, setTrials] = useState("80");
  const [obs, setObs] = useState("1000");
  const [ppy, setPpy] = useState("365");
  const [skew, setSkew] = useState("0");
  const [kurt, setKurt] = useState("3");

  const result = useMemo(
    () =>
      deflatedSharpe({
        sharpe: n(sharpe),
        nTrials: n(trials),
        nObs: n(obs),
        periodsPerYear: n(ppy),
        skew: n(skew),
        kurtosis: n(kurt),
      }),
    [sharpe, trials, obs, ppy, skew, kurt],
  );

  return (
    <section className="console-section p-4">
      <p className="label-xs">Step 4 · Multiple testing</p>
      <h3 className="mt-1 font-mono text-base font-semibold">Honest accounting</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Is your best result distinguishable from noise? Count every variation you tried — every
        parameter tweak is a trial.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NumField label="Annualized Sharpe (best)" value={sharpe} onChange={setSharpe} />
        <NumField label="Trials tested" value={trials} onChange={setTrials} />
        <NumField label="Return observations" value={obs} onChange={setObs} />
        <NumField
          label="Periods per year"
          value={ppy}
          onChange={setPpy}
          hint="365 for daily crypto"
        />
        <NumField label="Skew" value={skew} onChange={setSkew} />
        <NumField label="Kurtosis" value={kurt} onChange={setKurt} hint="3 = normal" />
      </div>
      {result ? (
        <>
          <div className="mt-3 divide-y divide-border border-t border-border">
            <ResultRow label="Deflated Sharpe" value={result.deflatedSharpe.toFixed(3)} emphasis />
            <ResultRow
              label="Best Sharpe expected from noise alone"
              value={result.expectedMaxFromNoise.toFixed(2)}
            />
            <ResultRow label="Verdict (needs > 0.95)" value={result.verdict} emphasis />
          </div>
          <Verdict ok={result.verdict === "PASS"}>
            {result.verdict === "PASS"
              ? "Clears the multiple-testing bar. That is one gate, not a green light — it still has to survive walk-forward."
              : "Indistinguishable from noise at this number of trials. That discovery is worth more than any strategy you were about to trade."}
          </Verdict>
          {n(sharpe) > 2 && (
            <Verdict ok={false}>
              Sharpe above 2 on daily crypto data is a red flag, not a trophy. It usually means
              leakage.
            </Verdict>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Check the inputs — observations must exceed 2.
        </p>
      )}
    </section>
  );
}

function PositionSizeTool() {
  const [capital, setCapital] = useState("10000");
  const [entry, setEntry] = useState("100");
  const [stop, setStop] = useState("95");
  const [risk, setRisk] = useState("1");
  const [cap, setCap] = useState("20");

  const result = useMemo(
    () => positionSize(n(capital), n(entry), n(stop), n(risk) / 100, n(cap) / 100),
    [capital, entry, stop, risk, cap],
  );

  return (
    <section className="console-section p-4">
      <p className="label-xs">Step 6 · Sizing</p>
      <h3 className="mt-1 font-mono text-base font-semibold">Position size</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Risk a fixed fraction of capital, then cap the position. For FX and index lots use the{" "}
        <Link to="/risk" className="text-primary underline underline-offset-2">
          position planner
        </Link>
        .
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NumField label="Capital" value={capital} onChange={setCapital} />
        <NumField label="Entry" value={entry} onChange={setEntry} />
        <NumField label="Stop" value={stop} onChange={setStop} />
        <NumField label="Risk per trade (%)" value={risk} onChange={setRisk} />
        <NumField label="Max position (% of capital)" value={cap} onChange={setCap} />
      </div>
      {result ? (
        <>
          <div className="mt-3 divide-y divide-border border-t border-border">
            <ResultRow label="Units" value={result.units.toFixed(6)} emphasis />
            <ResultRow label="Notional" value={result.notional.toFixed(2)} />
            <ResultRow label="% of capital" value={`${result.pctOfCapital.toFixed(1)}%`} />
            <ResultRow label="Loss if stopped" value={result.lossIfStopped.toFixed(2)} />
          </div>
          {result.capped && (
            <Verdict ok={false}>
              The position cap bound, so you risk less than your risk budget.
            </Verdict>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Capital and entry must be positive and the stop must differ from entry.
        </p>
      )}
    </section>
  );
}

function StreakTool() {
  const [risk, setRisk] = useState("1");
  const [losses, setLosses] = useState("12");
  const r = n(risk);
  const l = Math.max(1, Math.round(n(losses)) || 12);

  return (
    <section className="console-section p-4">
      <p className="label-xs">Step 6 · Sizing</p>
      <h3 className="mt-1 font-mono text-base font-semibold">Size for the path</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Twelve losses in a row happens to a 45% win rate roughly once a year. Try 1% against 5%.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NumField label="Risk per trade (%)" value={risk} onChange={setRisk} />
        <NumField label="Losses in a row" value={losses} onChange={setLosses} />
      </div>
      <div className="mt-3 border-t border-border pt-1">
        <StreakStress riskPct={r} losses={l} />
      </div>
    </section>
  );
}

function HealthTool() {
  const [btSharpe, setBtSharpe] = useState("1.4");
  const [btDd, setBtDd] = useState("12");
  const [liveSharpe, setLiveSharpe] = useState("0.5");
  const [liveDd, setLiveDd] = useState("8");

  const result = useMemo(
    () => healthCheck(n(liveSharpe), n(liveDd), n(btSharpe), n(btDd)),
    [liveSharpe, liveDd, btSharpe, btDd],
  );

  return (
    <section className="console-section p-4">
      <p className="label-xs">Step 8 · Production</p>
      <h3 className="mt-1 font-mono text-base font-semibold">Kill condition</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Decide the halt rule before you deploy. Halt if the live 30-day Sharpe falls below half the
        backtest Sharpe, or the drawdown passes 1.5× the backtest maximum.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NumField label="Backtest Sharpe" value={btSharpe} onChange={setBtSharpe} />
        <NumField label="Backtest max drawdown (%)" value={btDd} onChange={setBtDd} />
        <NumField label="Live 30-day Sharpe" value={liveSharpe} onChange={setLiveSharpe} />
        <NumField label="Live current drawdown (%)" value={liveDd} onChange={setLiveDd} />
      </div>
      <div className="mt-3 divide-y divide-border border-t border-border">
        <ResultRow label="Sharpe floor" value={result.sharpeFloor.toFixed(2)} />
        <ResultRow label="Drawdown limit" value={`${result.drawdownFloorPct.toFixed(1)}%`} />
        <ResultRow label="Action" value={result.action} emphasis />
      </div>
      <Verdict ok={result.action === "CONTINUE"}>
        {result.alerts.length
          ? `Halt: ${result.alerts.join(" + ")}. You will not be objective at the moment it triggers — follow the rule.`
          : "No alerts. Keep running the check daily."}
      </Verdict>
    </section>
  );
}

export function QuantLab() {
  return (
    <div className="grid gap-3">
      <section className="console-section p-4">
        <p className="label-xs">Lab</p>
        <h2 className="mt-1 font-mono text-lg font-semibold">Run the numbers</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The guide&apos;s validation maths as live calculators. The same functions ship as Python
          in <span className="num">quant-guide/quant_toolkit.py</span>.
        </p>
      </section>
      <DeflatedSharpeTool />
      <StreakTool />
      <PositionSizeTool />
      <HealthTool />
    </div>
  );
}
