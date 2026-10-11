/**
 * Risk Manager — a deterministic gate that sits between the AI analyst and any decision.
 *
 * The AI writes the plan; this module checks it against fixed rules and can only
 * make the verdict stricter, never looser. Pure functions, no network, no AI.
 * Rules come from the playbook: 1% risk (2% hard cap), 2:1 minimum reward-to-risk,
 * stop and target set before entry, and the daily loss / trade guard.
 */

export type Decision = "approved" | "watchlist" | "rejected";
export type CheckStatus = "pass" | "warn" | "fail" | "skip";

export type GateCheck = {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
};

export type AccountContext = {
  balance: number;
  /** Risk per trade as a percentage of balance. */
  riskPct: number;
  /** Risk already open in other trades, percentage of balance. */
  openRiskPct: number;
  /** Ceiling for open risk including this trade, percentage of balance. */
  maxOpenRiskPct: number;
  /** Current drawdown from the equity peak, percentage. */
  drawdownPct: number;
  /** Drawdown at which the desk stops approving anything, percentage. */
  maxDrawdownPct: number;
  /** Net loss so far today, as a positive number (0 when flat or up). */
  lossToday: number;
  maxDailyLoss: number | null;
  /** True when the daily guard (loss or trade count) is locked. */
  guardLocked: boolean;
  guardReason: string | null;
};

export type NewsContext = {
  /** False when the news service could not be reached. */
  known: boolean;
  newsMode: boolean;
  trigger: string | null;
};

export type GateSignal = {
  symbol: string;
  price: number | null;
  trend: "bullish" | "bearish" | "neutral";
  pattern: string | null;
  side: "long" | "short" | "none";
  entry: number | null;
  stop: number | null;
  target: number | null;
  atr: number | null;
  asOf: string | null;
};

export type GatePlan = {
  verdict: Decision;
  entry: number | null;
  stop: number | null;
  target: number | null;
};

export type Sizing = {
  riskAmount: number;
  stopPct: number;
  /** Position value that risks exactly riskAmount over the stop distance. */
  notional: number;
  leverage: number;
  rewardToRisk: number | null;
};

export type GateResult = {
  decision: Decision;
  /** What the AI analyst said, or null when it was unavailable. */
  aiVerdict: Decision | null;
  checks: GateCheck[];
  sizing: Sizing | null;
  /** Labels of the checks that pulled an AI "approved" down. Empty otherwise. */
  downgradedBy: string[];
};

export const DEFAULT_ACCOUNT: AccountContext = {
  balance: 10_000,
  riskPct: 1,
  openRiskPct: 0,
  maxOpenRiskPct: 3,
  drawdownPct: 0,
  maxDrawdownPct: 10,
  lossToday: 0,
  maxDailyLoss: null,
  guardLocked: false,
  guardReason: null,
};

const FRESH_MINUTES = 45;
const STALE_MINUTES = 120;
const LEVEL_TOLERANCE = 0.002;

const ok = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/** Twelve Data returns "YYYY-MM-DD HH:mm:ss" in UTC (the request pins timezone=UTC). */
export function barAgeMinutes(asOf: string | null, now: number): number | null {
  if (!asOf) return null;
  const parsed = Date.parse(asOf.includes("T") ? asOf : `${asOf.replace(" ", "T")}Z`);
  return Number.isFinite(parsed) ? (now - parsed) / 60_000 : null;
}

function check(id: string, label: string, status: CheckStatus, detail: string): GateCheck {
  return { id, label, status, detail };
}

export function evaluateGate(input: {
  signal: GateSignal;
  plan: GatePlan | null;
  account: AccountContext;
  news: NewsContext;
  now?: number;
}): GateResult {
  const { signal, plan, account, news } = input;
  const now = input.now ?? Date.now();
  const checks: GateCheck[] = [];

  // Judge the plan the trader would actually act on: the AI's levels when present, else the engine's.
  const entry = plan?.entry ?? signal.entry;
  const stop = plan?.stop ?? signal.stop;
  const target = plan?.target ?? signal.target;
  const side = signal.side;

  // 1. AI analyst — a veto stands.
  if (plan) {
    checks.push(
      check(
        "ai",
        "AI analyst",
        plan.verdict === "approved" ? "pass" : plan.verdict === "watchlist" ? "warn" : "fail",
        plan.verdict === "approved"
          ? "The analyst approved the setup."
          : plan.verdict === "watchlist"
            ? "The analyst put this on the watchlist, not actionable yet."
            : "The analyst rejected this setup.",
      ),
    );
  } else {
    checks.push(
      check(
        "ai",
        "AI analyst",
        "skip",
        "No AI plan this pass — the gate judged the computed signal alone.",
      ),
    );
  }

  // 2. Data freshness.
  const age = barAgeMinutes(signal.asOf, now);
  if (age === null) {
    checks.push(
      check("fresh", "Data freshness", "fail", "No price timestamp — cannot act on this."),
    );
  } else if (age <= FRESH_MINUTES) {
    checks.push(
      check(
        "fresh",
        "Data freshness",
        "pass",
        `Latest bar is ${Math.max(0, Math.round(age))} min old.`,
      ),
    );
  } else if (age <= STALE_MINUTES) {
    checks.push(
      check(
        "fresh",
        "Data freshness",
        "warn",
        `Latest bar is ${Math.round(age)} min old — feed delayed or market quiet.`,
      ),
    );
  } else {
    checks.push(
      check(
        "fresh",
        "Data freshness",
        "fail",
        `Latest bar is ${Math.round(age / 60)} h old — the market is probably closed.`,
      ),
    );
  }

  // 3. Is there a setup, and are the levels coherent?
  let levelsValid = false;
  if (side === "none") {
    checks.push(
      check(
        "levels",
        "Trade plan levels",
        "fail",
        "No setup agrees with the trend — nothing to trade.",
      ),
    );
  } else if (!ok(entry) || !ok(stop) || !ok(target)) {
    checks.push(
      check(
        "levels",
        "Trade plan levels",
        "fail",
        "Entry, stop and target must all be set before entry.",
      ),
    );
  } else {
    const coherent =
      side === "long" ? stop < entry && entry < target : target < entry && entry < stop;
    levelsValid = coherent;
    checks.push(
      check(
        "levels",
        "Trade plan levels",
        coherent ? "pass" : "fail",
        coherent
          ? `Stop and target sit on the correct sides of entry for a ${side}.`
          : `Levels are not coherent for a ${side}: stop must be ${side === "long" ? "below" : "above"} entry and target the other way.`,
      ),
    );
  }

  // 4. AI levels must match the computed signal (guards against invented numbers).
  if (plan && ok(plan.entry) && ok(plan.stop) && ok(plan.target)) {
    if (ok(signal.entry) && ok(signal.stop) && ok(signal.target)) {
      const base = signal.entry;
      const worst = Math.max(
        Math.abs(plan.entry - signal.entry),
        Math.abs(plan.stop - signal.stop),
        Math.abs(plan.target - signal.target),
      );
      const drift = worst / base;
      checks.push(
        check(
          "match",
          "Plan matches the engine",
          drift <= LEVEL_TOLERANCE ? "pass" : "fail",
          drift <= LEVEL_TOLERANCE
            ? "AI levels agree with the computed signal."
            : `AI levels drift ${(drift * 100).toFixed(2)}% from the computed signal — do not trust them.`,
        ),
      );
    } else {
      checks.push(
        check(
          "match",
          "Plan matches the engine",
          "fail",
          "The AI proposed levels but the engine found no setup.",
        ),
      );
    }
  } else {
    checks.push(check("match", "Plan matches the engine", "skip", "No AI levels to compare."));
  }

  // 5. Reward-to-risk and sizing — only meaningful with coherent levels.
  let sizing: Sizing | null = null;
  if (levelsValid && ok(entry) && ok(stop) && ok(target)) {
    const stopDistance = Math.abs(entry - stop);
    const rr = Math.abs(target - entry) / stopDistance;
    checks.push(
      check(
        "rr",
        "Reward-to-risk",
        rr >= 1.99 ? "pass" : "fail",
        rr >= 1.99
          ? `${rr.toFixed(2)} : 1 meets the 2 : 1 minimum.`
          : `${rr.toFixed(2)} : 1 is under the 2 : 1 minimum — skip it.`,
      ),
    );

    const stopPct = stopDistance / entry;
    const riskAmount = (account.balance * account.riskPct) / 100;
    if (account.balance > 0 && account.riskPct > 0 && stopPct > 0) {
      // Sized from percentage distance so the QQQ proxy for NAS100 sizes correctly.
      const notional = riskAmount / stopPct;
      const leverage = notional / account.balance;
      sizing = { riskAmount, stopPct, notional, leverage, rewardToRisk: rr };
      checks.push(
        check(
          "size",
          "Position size",
          leverage > 20 ? "warn" : "pass",
          `Risking ${riskAmount.toFixed(2)} over a ${(stopPct * 100).toFixed(2)}% stop means a position worth ${notional.toFixed(0)} (${leverage.toFixed(1)}× the account).${leverage > 20 ? " Confirm the margin with your broker." : ""}`,
        ),
      );
    } else {
      checks.push(
        check(
          "size",
          "Position size",
          "fail",
          "Balance and risk per trade must be positive to size the trade.",
        ),
      );
    }

    // Stop width against ATR.
    if (ok(signal.atr)) {
      const atrs = stopDistance / signal.atr;
      checks.push(
        check(
          "vol",
          "Volatility",
          atrs < 0.5 || atrs > 3 ? "warn" : "pass",
          atrs < 0.5
            ? `Stop is only ${atrs.toFixed(1)}× ATR — normal noise could take it out.`
            : atrs > 3
              ? `Stop is ${atrs.toFixed(1)}× ATR — very wide for a 15-minute setup.`
              : `Stop is ${atrs.toFixed(1)}× ATR — a sensible distance.`,
        ),
      );
    } else {
      checks.push(check("vol", "Volatility", "skip", "No ATR available for this instrument."));
    }
  } else {
    checks.push(check("rr", "Reward-to-risk", "skip", "Needs coherent levels."));
    checks.push(check("size", "Position size", "skip", "Needs coherent levels."));
    checks.push(check("vol", "Volatility", "skip", "Needs coherent levels."));
  }

  // 6. Trend agreement.
  if (side !== "none") {
    const agrees = side === "long" ? signal.trend === "bullish" : signal.trend === "bearish";
    checks.push(
      check(
        "trend",
        "Trend agreement",
        agrees ? "pass" : signal.trend === "neutral" ? "warn" : "fail",
        agrees
          ? `The ${signal.trend} 20/50 EMA trend agrees with the ${side}.`
          : signal.trend === "neutral"
            ? "Trend is neutral — the setup has no trend behind it yet."
            : `The ${signal.trend} trend fights this ${side}.`,
      ),
    );
  } else {
    checks.push(check("trend", "Trend agreement", "skip", "No setup."));
  }

  // 7. Risk budget: per trade, total open risk, drawdown, daily limits.
  checks.push(
    check(
      "risk",
      "Risk per trade",
      account.riskPct <= 0 || account.riskPct > 2 ? "fail" : account.riskPct > 1 ? "warn" : "pass",
      account.riskPct <= 0
        ? "Risk per trade must be above zero."
        : account.riskPct > 2
          ? `${account.riskPct}% is past the 2% hard cap.`
          : account.riskPct > 1
            ? `${account.riskPct}% is above the 1% guideline (2% is the hard cap).`
            : `${account.riskPct}% is within the 1% guideline.`,
    ),
  );

  const totalOpen = account.openRiskPct + account.riskPct;
  checks.push(
    check(
      "exposure",
      "Total exposure",
      totalOpen <= account.maxOpenRiskPct ? "pass" : "fail",
      `Open risk would be ${totalOpen.toFixed(1)}% against a ${account.maxOpenRiskPct}% ceiling.`,
    ),
  );

  checks.push(
    check(
      "drawdown",
      "Drawdown",
      account.drawdownPct >= account.maxDrawdownPct
        ? "fail"
        : account.drawdownPct >= account.maxDrawdownPct / 2
          ? "warn"
          : "pass",
      account.drawdownPct >= account.maxDrawdownPct
        ? `Drawdown ${account.drawdownPct}% has hit the ${account.maxDrawdownPct}% limit — stop approving trades.`
        : `Drawdown ${account.drawdownPct}% against a ${account.maxDrawdownPct}% limit.`,
    ),
  );

  if (account.guardLocked) {
    checks.push(
      check("guard", "Daily guard", "fail", account.guardReason ?? "The daily guard is locked."),
    );
  } else {
    checks.push(check("guard", "Daily guard", "pass", "Daily loss and trade limits are not hit."));
  }

  if (account.maxDailyLoss !== null && account.maxDailyLoss > 0) {
    const remaining = account.maxDailyLoss - Math.max(0, account.lossToday);
    const riskAmount = (account.balance * account.riskPct) / 100;
    checks.push(
      check(
        "maxloss",
        "Maximum loss",
        riskAmount <= remaining ? "pass" : "fail",
        riskAmount <= remaining
          ? `This trade risks ${riskAmount.toFixed(2)}; ${remaining.toFixed(2)} of today's loss allowance remains.`
          : `This trade risks ${riskAmount.toFixed(2)} but only ${Math.max(0, remaining).toFixed(2)} of today's loss allowance remains.`,
      ),
    );
  } else {
    checks.push(
      check("maxloss", "Maximum loss", "skip", "No daily loss limit set in the risk guard."),
    );
  }

  // 8. News.
  if (!news.known) {
    checks.push(
      check("news", "News", "skip", "News service not reachable — check the calendar yourself."),
    );
  } else if (news.newsMode) {
    checks.push(
      check(
        "news",
        "News",
        "warn",
        `News mode is on${news.trigger ? ` (${news.trigger})` : ""} — stand aside until it passes.`,
      ),
    );
  } else {
    checks.push(check("news", "News", "pass", "No high-impact event inside the news window."));
  }

  const anyFail = checks.some((c) => c.status === "fail");
  const anyWarn = checks.some((c) => c.status === "warn");
  const decision: Decision = anyFail ? "rejected" : anyWarn ? "watchlist" : "approved";

  const aiVerdict = plan?.verdict ?? null;
  const downgradedBy =
    aiVerdict === "approved" && decision !== "approved"
      ? checks
          .filter((c) => (c.status === "fail" || c.status === "warn") && c.id !== "ai")
          .map((c) => c.label)
      : [];

  return { decision, aiVerdict, checks, sizing, downgradedBy };
}
