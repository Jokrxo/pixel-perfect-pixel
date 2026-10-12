import type { TradePlan } from "@/lib/analyst.functions";

export function planGeometry(plan: TradePlan) {
  const { entry, stop, target } = plan;
  if (entry === null || stop === null || target === null ||
    ![entry, stop, target].every(Number.isFinite) || entry <= 0 || stop <= 0 || target <= 0) return null;
  const long = stop < entry && target > entry;
  const short = stop > entry && target < entry;
  if (!long && !short) return null;
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  return { entry, stop, target, risk, reward, rr: reward / risk, stopPct: risk / entry * 100, side: long ? "Long" : "Short" };
}