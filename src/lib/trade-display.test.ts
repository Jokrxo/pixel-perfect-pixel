import { describe, expect, it } from "bun:test";
import { canProceedWithPlan, groundPlanInSignal, planGeometry } from "@/lib/trade-display";
import type { TradePlan } from "@/lib/analyst.functions";
import type { InstrumentSignal } from "@/lib/signals.server";

const plan: TradePlan = {
  symbol: "XAUUSD",
  verdict: "approved",
  bias: "bullish",
  summary: "A setup is present.",
  setup: "Bullish engulfing bar",
  entry: 999,
  stop: 998,
  target: 1001,
  riskNote: "AI text.",
  reasoning: "The commentary.",
};

const signal: InstrumentSignal = {
  symbol: "XAUUSD",
  label: "Gold / US Dollar",
  price: 100,
  changePercent: 0.1,
  trend: "bullish",
  pattern: "Bullish engulfing bar",
  side: "long",
  entry: 100,
  stop: 95,
  target: 110,
  reason: "Pattern aligns with trend.",
  asOf: "2026-01-01 10:00:00",
};

describe("analyst trade displays", () => {
  it("uses deterministic signal levels instead of AI-generated prices", () => {
    const grounded = groundPlanInSignal(plan, signal);
    expect(grounded.entry).toBe(100);
    expect(grounded.stop).toBe(95);
    expect(grounded.target).toBe(110);
    expect(grounded.verdict).toBe("approved");
  });

  it("does not approve a signal without a qualifying pattern or aligned side", () => {
    const noPattern = groundPlanInSignal(plan, { ...signal, pattern: null, entry: null, stop: null, target: null, side: "none" });
    const unaligned = groundPlanInSignal(plan, { ...signal, side: "none", entry: null, stop: null, target: null });
    expect(noPattern.verdict).toBe("rejected");
    expect(unaligned.verdict).toBe("watchlist");
    expect(planGeometry(noPattern)).toBeNull();
  });

  it("keeps neutral trends on watchlist and rejects less than 2R", () => {
    const neutral = groundPlanInSignal(plan, { ...signal, trend: "neutral" });
    const underTwoR = groundPlanInSignal(plan, { ...signal, target: 109.9 });
    expect(neutral.verdict).toBe("watchlist");
    expect(underTwoR.verdict).toBe("rejected");
  });

  it("draws only finite, directionally valid levels", () => {
    expect(planGeometry({ entry: 100, stop: 95, target: 110 })).not.toBeNull();
    expect(planGeometry({ entry: 100, stop: 105, target: 95 })).not.toBeNull();
    expect(planGeometry({ entry: 100, stop: 95, target: 90 })).toBeNull();
    expect(planGeometry({ entry: 100, stop: 95, target: Number.POSITIVE_INFINITY })).toBeNull();
  });

  it("requires an approved 2R plan and a ready, unlocked daily guard before navigation", () => {
    const approved = groundPlanInSignal(plan, signal);
    const watchlist = groundPlanInSignal(plan, { ...signal, trend: "neutral" });
    expect(canProceedWithPlan(approved, { ready: true, locked: false })).toBe(true);
    expect(canProceedWithPlan(approved, { ready: false, locked: false })).toBe(false);
    expect(canProceedWithPlan(approved, { ready: true, locked: true })).toBe(false);
    expect(canProceedWithPlan(watchlist, { ready: true, locked: false })).toBe(false);
  });
});