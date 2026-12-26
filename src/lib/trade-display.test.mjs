import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canProceedWithPlan, groundPlanInSignal, planGeometry } from "./trade-display.ts";

const plan = {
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

const signal = {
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
    assert.equal(grounded.entry, 100);
    assert.equal(grounded.stop, 95);
    assert.equal(grounded.target, 110);
    assert.equal(grounded.verdict, "approved");
  });

  it("does not approve a signal without a qualifying pattern or aligned side", () => {
    const noPattern = groundPlanInSignal(plan, { ...signal, pattern: null, entry: null, stop: null, target: null, side: "none" });
    const unaligned = groundPlanInSignal(plan, { ...signal, side: "none", entry: null, stop: null, target: null });
    assert.equal(noPattern.verdict, "rejected");
    assert.equal(unaligned.verdict, "watchlist");
    assert.equal(planGeometry(noPattern), null);
  });

  it("keeps neutral trends on watchlist and rejects less than 2R", () => {
    const neutral = groundPlanInSignal(plan, { ...signal, trend: "neutral" });
    const underTwoR = groundPlanInSignal(plan, { ...signal, target: 109.9 });
    assert.equal(neutral.verdict, "watchlist");
    assert.equal(underTwoR.verdict, "rejected");
  });

  it("draws only finite, directionally valid levels", () => {
    assert.notEqual(planGeometry({ entry: 100, stop: 95, target: 110 }), null);
    assert.notEqual(planGeometry({ entry: 100, stop: 105, target: 95 }), null);
    assert.equal(planGeometry({ entry: 100, stop: 95, target: 90 }), null);
    assert.equal(planGeometry({ entry: 100, stop: 95, target: Number.POSITIVE_INFINITY }), null);
  });

  it("requires an approved 2R plan and ready, unlocked daily guard before navigation", () => {
    const approved = groundPlanInSignal(plan, signal);
    const watchlist = groundPlanInSignal(plan, { ...signal, trend: "neutral" });
    assert.equal(canProceedWithPlan(approved, { ready: true, locked: false }), true);
    assert.equal(canProceedWithPlan(approved, { ready: false, locked: false }), false);
    assert.equal(canProceedWithPlan(approved, { ready: true, locked: true }), false);
    assert.equal(canProceedWithPlan(watchlist, { ready: true, locked: false }), false);
  });
});