import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type JournalReviewResult =
  | { available: true; review: string }
  | { available: false; reason: string };

const SYSTEM_PROMPT = [
  "You are a trading coach reviewing a retail trader's journal.",
  "The trader follows ICT concepts and a candlestick playbook (pin bars, engulfing bars, inside bars, morning/evening stars, tweezers).",
  "Their money rules: risk at most 1% per trade (2% hard cap), minimum 2:1 reward-to-risk, stop and target set before entry, every trade journaled.",
  "",
  "Review the trades and stats provided. Write concise markdown with these sections:",
  "## What the numbers say — win rate, profit factor, expectancy, drawdown, streaks, in plain language.",
  "## What you are doing well — specific, tied to their actual trades.",
  "## Where you are leaking money — the two or three costliest habits visible in the data.",
  "## Next five trades — concrete rules to follow for the next five trades.",
  "",
  "Be direct and specific. Reference their actual pairs, setups and sessions. Never promise profits.",
].join("\n");

export const reviewMyTrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<JournalReviewResult> => {
    const { data, error } = await context.supabase
      .from("journal_trades")
      .select("*")
      .order("trade_date", { ascending: false })
      .limit(30);

    if (error) {
      return { available: false, reason: "Could not load your journal entries." };
    }

    const trades = (data ?? []) as Array<Record<string, unknown>>;
    const closed = trades.filter((t) => t["net_gain"] !== null);
    if (closed.length < 3) {
      return {
        available: false,
        reason:
          "Log at least 3 closed trades first — the coach needs a little history before it can say anything useful.",
      };
    }

    const wins = closed.filter((t) => Number(t["net_gain"]) > 0);
    const losses = closed.filter((t) => Number(t["net_gain"]) < 0);
    const totalNet = closed.reduce((sum, t) => sum + Number(t["net_gain"] ?? 0), 0);
    const grossWin = wins.reduce((sum, t) => sum + Number(t["net_gain"]), 0);
    const grossLoss = Math.abs(losses.reduce((sum, t) => sum + Number(t["net_gain"]), 0));

    const brief = [
      `Closed trades: ${closed.length} (${wins.length} wins, ${losses.length} losses)`,
      `Win rate: ${closed.length ? ((wins.length / closed.length) * 100).toFixed(1) : 0}%`,
      `Net result: ${totalNet.toFixed(2)}`,
      `Profit factor: ${grossLoss ? (grossWin / grossLoss).toFixed(2) : "n/a"}`,
      "",
      "Most recent trades (newest first):",
      ...trades.slice(0, 20).map((t) =>
        [
          `- ${t["trade_date"]} ${t["trade_time"] ?? ""} | ${t["pair"]} | ${t["side"]} | setup: ${t["setup"] ?? "n/a"}`,
          `| entry ${t["entry_price"] ?? "?"} stop ${t["stop_loss"] ?? "?"} target ${t["take_profit"] ?? "?"} exit ${t["exit_price"] ?? "open"}`,
          `| net ${t["net_gain"] ?? "open"} | conditions: ${t["market_conditions"] ?? "n/a"} | notes: ${t["notes"] ?? "none"}`,
        ].join(" "),
      ),
    ].join("\n");

    try {
      const { generateText } = await import("@/lib/ai/gateway.server");
      const review = await generateText({
        system: SYSTEM_PROMPT,
        prompt: `Here is my journal. Review it.\n\n${brief}`,
      });
      return { available: true, review };
    } catch (error) {
      return {
        available: false,
        reason:
          error instanceof Error
            ? `The coach could not complete the review: ${error.message}`
            : "The coach could not complete the review.",
      };
    }
  });
