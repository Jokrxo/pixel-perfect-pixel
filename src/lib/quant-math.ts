/**
 * Browser ports of the Claude Trading Guide tools (see quant-guide/quant_toolkit.py).
 * Kept dependency-free so the numbers can be checked against scipy.
 */

const EULER = 0.5772156649;

/** Standard normal CDF (Abramowitz–Stegun 7.1.26 erf approximation, |err| < 1.5e-7). */
export function normCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const erf = 1 - poly * Math.exp(-z * z);
  return 0.5 * (1 + sign * erf);
}

/** Inverse standard normal CDF (Acklam's algorithm, relative error ~1e-9). */
export function normPpf(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [
    -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716,
    2.506628277459239,
  ];
  const b = [
    -54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972,
    -13.28068155288572,
  ];
  const c = [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const low = 0.02425;
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
    );
  }
  if (p > 1 - low) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return (
      -(((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
    );
  }
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) /
    (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1)
  );
}

export type DeflatedSharpeInput = {
  sharpe: number;
  nTrials: number;
  nObs: number;
  skew?: number;
  kurtosis?: number;
  periodsPerYear?: number;
  sharpeVar?: number;
};

export type DeflatedSharpeResult = {
  deflatedSharpe: number;
  expectedMaxFromNoise: number;
  verdict: "PASS" | "REJECT";
};

/** Bailey & López de Prado deflated Sharpe, per-period units (matches deflated_sharpe in the toolkit). */
export function deflatedSharpe(input: DeflatedSharpeInput): DeflatedSharpeResult | null {
  const { sharpe, nTrials, nObs, skew = 0, kurtosis = 3, periodsPerYear = 365, sharpeVar } = input;
  if (!(nObs > 2) || !(periodsPerYear > 0) || !(nTrials >= 1)) return null;

  const sr = sharpe / Math.sqrt(periodsPerYear);
  const variance = sharpeVar ?? 1 / (nObs - 1);
  const expectedMax =
    nTrials < 2
      ? 0
      : Math.sqrt(variance) *
        ((1 - EULER) * normPpf(1 - 1 / nTrials) + EULER * normPpf(1 - 1 / (nTrials * Math.E)));

  const denomSq = 1 - skew * sr + ((kurtosis - 1) / 4) * sr * sr;
  if (!(denomSq > 0)) return null;
  const dsr = normCdf(((sr - expectedMax) * Math.sqrt(nObs - 1)) / Math.sqrt(denomSq));

  return {
    deflatedSharpe: dsr,
    expectedMaxFromNoise: expectedMax * Math.sqrt(periodsPerYear),
    verdict: dsr > 0.95 ? "PASS" : "REJECT",
  };
}

export type PositionSize = {
  units: number;
  notional: number;
  pctOfCapital: number;
  lossIfStopped: number;
  capped: boolean;
};

/** position_size from the guide: risk a fixed fraction, then cap the position. */
export function positionSize(
  capital: number,
  entry: number,
  stop: number,
  riskPct = 0.01,
  maxPositionPct = 0.2,
): PositionSize | null {
  const riskPerUnit = Math.abs(entry - stop);
  if (!(capital > 0) || !(entry > 0) || riskPerUnit === 0) return null;
  let units = (capital * riskPct) / riskPerUnit;
  let notional = units * entry;
  const cap = capital * maxPositionPct;
  let capped = false;
  if (notional > cap) {
    units = cap / entry;
    notional = cap;
    capped = true;
  }
  return {
    units,
    notional,
    pctOfCapital: (notional / capital) * 100,
    lossIfStopped: units * riskPerUnit,
    capped,
  };
}

export type StreakResult = {
  drawdownPct: number;
  equityLeft: number;
  gainToRecoverPct: number;
};

/** Equity after `losses` consecutive full-risk losses, and the gain needed to get back. */
export function losingStreak(
  riskPct: number,
  losses: number,
  capital = 10_000,
): StreakResult | null {
  if (!(riskPct > 0) || riskPct >= 1 || !(losses >= 1)) return null;
  const remaining = Math.pow(1 - riskPct, losses);
  return {
    drawdownPct: (1 - remaining) * 100,
    equityLeft: capital * remaining,
    gainToRecoverPct: (1 / remaining - 1) * 100,
  };
}

export type HealthResult = {
  alerts: ("SHARPE_DECAY" | "DRAWDOWN_EXCEEDED")[];
  action: "HALT" | "CONTINUE";
  sharpeFloor: number;
  drawdownFloorPct: number;
};

/** health_check thresholds: halt below half the backtest Sharpe or past 1.5× its max drawdown. */
export function healthCheck(
  liveSharpe: number,
  currentDdPct: number,
  backtestSharpe: number,
  backtestMaxDdPct: number,
): HealthResult {
  const sharpeFloor = backtestSharpe * 0.5;
  const drawdownFloorPct = -Math.abs(backtestMaxDdPct) * 1.5;
  const alerts: HealthResult["alerts"] = [];
  if (liveSharpe < sharpeFloor) alerts.push("SHARPE_DECAY");
  if (-Math.abs(currentDdPct) < drawdownFloorPct) alerts.push("DRAWDOWN_EXCEEDED");
  return { alerts, action: alerts.length ? "HALT" : "CONTINUE", sharpeFloor, drawdownFloorPct };
}
