import { createServerFn } from "@tanstack/react-start";

import { computeSignals, type SignalsResult } from "@/lib/signals.server";
import { groundPlanInSignal } from "@/lib/trade-display";

export type TradePlan = {
  symbol: string;
  verdict: "approved" | "watchlist" | "rejected";
  bias: "bullish" | "bearish" | "neutral";
  summary: string;
  setup: string | null;
  entry: number | null;
  stop: number | null;
  target: number | null;
  marketAsOf?: string | null;
  riskNote: string;
  reasoning: string;
};

export type AnalystResult = {
  available: boolean;
  reason: string | null;
  generatedAt: string;
  plans: TradePlan[];
};

const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    plans: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "symbol",
          "verdict",
          "bias",
          "summary",
          "setup",
          "entry",
          "stop",
          "target",
          "riskNote",
          "reasoning",
        ],
        properties: {
          symbol: { type: "string" },
          verdict: { type: "string", enum: ["approved", "watchlist", "rejected"] },
          bias: { type: "string", enum: ["bullish", "bearish", "neutral"] },
          summary: { type: "string" },
          setup: { type: ["string", "null"] },
          entry: { type: ["number", "null"] },
          stop: { type: ["number", "null"] },
          target: { type: ["number", "null"] },
          riskNote: { type: "string" },
          reasoning: { type: "string" },
        },
      },
    },
  },
  required: ["plans"],
};

const SYSTEM_PROMPT = [
  "You are the analyst desk of an ICT (Inner Circle Trader) market companion for retail traders.",
  "You receive computed 15-minute signals for NAS100 (read through the QQQ ETF proxy) and XAUUSD.",
  "Your job, for each instrument: scan the signal, decide a verdict, and write a disciplined trade plan.",
  "",
  "Verdict rules:",
  "- approved: a candlestick setup agrees with the 20/50 EMA trend, entry/stop/target exist, and reward-to-risk is at least 2:1.",
  "- watchlist: a pattern is forming but fights the trend, or the trend is neutral — interesting, not actionable yet.",
  "- rejected: no pattern, or the setup would break the money rules.",
  "",
  "Money rules you must enforce (from the trader's playbook):",
  "- Risk at most 1% of the account per trade, never more than 2%.",
  "- Minimum 2:1 reward-to-risk. Stop and target must be set before entry.",
  "- NAS100 levels come from the QQQ proxy — remind the trader to size from percentage distance, not raw levels.",
  "",
  "Keep every field short and concrete. summary: one sentence. reasoning: two to three sentences naming the pattern, trend and levels. riskNote: one sentence on sizing/invalidation.",
  "This is educational context for the trader's own decisions — never promise outcomes.",
].join("\n");

let cache: { at: number; result: AnalystResult } | null = null;
const CACHE_MS = 5 * 60_000;

export const getAiTradePlans = createServerFn({ method: "GET" }).handler(
  async (): Promise<AnalystResult> => {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.result;

    const signals: SignalsResult = await computeSignals();
    if (!signals.available || signals.signals.length === 0) {
      return {
        available: false,
        reason: signals.reason ?? "Live signals are unavailable, so the analyst has nothing to read.",
        generatedAt: new Date().toISOString(),
        plans: [],
      };
    }

    const marketBrief = signals.signals
      .map((s) =>
        [
          `Symbol: ${s.symbol} (${s.label})`,
          `Last price: ${s.price ?? "n/a"} (${s.changePercent ?? 0}% last bar)`,
          `Trend (20/50 EMA): ${s.trend}`,
          `Pattern: ${s.pattern ?? "none"}`,
          `Computed side: ${s.side}`,
          `Entry: ${s.entry ?? "n/a"}, Stop: ${s.stop ?? "n/a"}, Target: ${s.target ?? "n/a"}`,
          `Engine note: ${s.reason}`,
          `As of: ${s.asOf ?? "unknown"}`,
        ].join("\n"),
      )
      .join("\n\n");

    try {
      const { generateStructured } = await import("@/lib/ai/gateway.server");
      const { plans } = await generateStructured<{ plans: TradePlan[] }>({
        system: SYSTEM_PROMPT,
        prompt: `Here are the latest computed signals. Produce one trade plan per symbol.\n\n${marketBrief}`,
        schema: PLAN_SCHEMA,
        schemaName: "trade_plans",
      });

      const planBySymbol = new Map(plans.map((plan) => [plan.symbol, plan]));
      const groundedPlans = signals.signals.map((signal) => {
        const aiPlan = planBySymbol.get(signal.symbol) ?? {
          symbol: signal.symbol,
          verdict: "rejected" as const,
          bias: signal.trend,
          summary: "The AI commentary was unavailable; levels and status use the deterministic signal engine only.",
          setup: signal.pattern,
          entry: signal.entry,
          stop: signal.stop,
          target: signal.target,
          riskNote: "Do not treat this instrument as an actionable trade without a complete review.",
          reasoning: "No AI commentary was returned for this instrument.",
        };
        return groundPlanInSignal(aiPlan, signal);
      });

      const result: AnalystResult = {
        available: true,
        reason: null,
        generatedAt: new Date().toISOString(),
        plans: groundedPlans,
      };
      cache = { at: Date.now(), result };
      return result;
    } catch (error) {
      return {
        available: false,
        reason:
          error instanceof Error
            ? `The AI analyst could not complete this pass: ${error.message}`
            : "The AI analyst could not complete this pass.",
        generatedAt: new Date().toISOString(),
        plans: [],
      };
    }
  },
);
