import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PROVIDER: Record<string, string> = { NAS100: "QQQ", XAUUSD: "XAU/USD" };
const EXPIRE_MS = 3 * 24 * 60 * 60 * 1000;

type Bar = { t: number; h: number; l: number; c: number };

async function fetchBars(symbol: string, apiKey: string): Promise<Bar[]> {
  const url =
    "https://api.twelvedata.com/time_series" +
    `?symbol=${encodeURIComponent(symbol)}&interval=15min&outputsize=300&timezone=UTC&apikey=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { values?: Array<Record<string, string>> };
  if (!Array.isArray(json.values)) throw new Error("Provider error");
  return json.values
    .map((v) => ({
      t: Date.parse(`${(v["datetime"] ?? "").replace(" ", "T")}Z`),
      h: Number(v["high"]),
      l: Number(v["low"]),
      c: Number(v["close"]),
    }))
    .reverse();
}

/** Checks every open saved signal against the candles since it fired: first touch of stop = loss, target = win. */
export const scoreSignals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const apiKey = process.env["TWELVEDATA_API_KEY"];
    const { supabase } = context;
    const { data: open, error } = await supabase
      .from("signal_log")
      .select("*")
      .eq("status", "open");
    if (error) throw new Error(error.message);
    if (!open?.length || !apiKey) return { updated: 0 };

    const symbols = [...new Set(open.map((s) => s.symbol))].filter((s) => PROVIDER[s]);
    const bars: Record<string, Bar[]> = {};
    await Promise.all(
      symbols.map(async (s) => {
        try {
          bars[s] = await fetchBars(PROVIDER[s]!, apiKey);
        } catch {
          bars[s] = [];
        }
      }),
    );

    let updated = 0;
    for (const sig of open) {
      const series = bars[sig.symbol] ?? [];
      const firedAt = sig.candle_time
        ? Date.parse(`${sig.candle_time.replace(" ", "T")}Z`)
        : Date.parse(sig.created_at);
      const after = series.filter((b) => b.t > firedAt);
      let status: string | null = null;
      let price: number | null = null;
      let at: number | null = null;
      for (const b of after) {
        const hitStop = sig.side === "long" ? b.l <= sig.stop : b.h >= sig.stop;
        const hitTarget = sig.side === "long" ? b.h >= sig.target : b.l <= sig.target;
        if (hitStop) {
          status = "loss";
          price = sig.stop;
          at = b.t;
          break;
        }
        if (hitTarget) {
          status = "win";
          price = sig.target;
          at = b.t;
          break;
        }
      }
      if (!status && Date.now() - Date.parse(sig.created_at) > EXPIRE_MS) {
        status = "expired";
        price = after[after.length - 1]?.c ?? null;
        at = Date.now();
      }
      if (status) {
        await supabase
          .from("signal_log")
          .update({ status, resolved_price: price, resolved_at: new Date(at!).toISOString() })
          .eq("id", sig.id);
        updated++;
      }
    }
    return { updated };
  });
