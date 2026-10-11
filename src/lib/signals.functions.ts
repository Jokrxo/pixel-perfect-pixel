import { createServerFn } from "@tanstack/react-start";

export type SignalTrend = "bullish" | "bearish" | "neutral";
export type SignalSide = "long" | "short" | "none";

export type InstrumentSignal = {
  symbol: string;
  label: string;
  price: number | null;
  changePercent: number | null;
  trend: SignalTrend;
  pattern: string | null;
  side: SignalSide;
  entry: number | null;
  stop: number | null;
  target: number | null;
  /** Average true range (14 bars) in price units — lets the risk gate judge stop width. */
  atr: number | null;
  reason: string;
  asOf: string | null;
};

export type SignalsResult = {
  available: boolean;
  reason: string | null;
  signals: InstrumentSignal[];
};

/**
 * Twelve Data symbols for our instruments. The raw US 100 index is not on
 * Twelve Data's free plan, so we read QQQ — the Nasdaq-100 ETF that tracks
 * the same basket — and label it clearly as a proxy. Gold is native.
 */
const PROVIDER_SYMBOLS: Record<string, { provider: string; label: string }> = {
  NAS100: { provider: "QQQ", label: "US Tech 100 — via QQQ ETF proxy" },
  XAUUSD: { provider: "XAU/USD", label: "Gold / US Dollar" },
};

type Bar = { t: string; o: number; h: number; l: number; c: number };

function emaSeries(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = values[0] ?? 0;
  values.forEach((v, i) => {
    prev = i === 0 ? v : v * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}

function averageTrueRange(bars: Bar[], period = 14): number {
  const trs: number[] = [];
  for (let i = 1; i < Math.min(bars.length, period + 1); i++) {
    const b = bars[i]!;
    const p = bars[i - 1]!;
    trs.push(Math.max(b.h - b.l, Math.abs(b.h - p.c), Math.abs(b.l - p.c)));
  }
  if (!trs.length) return 0;
  return trs.reduce((sum, tr) => sum + tr, 0) / trs.length;
}

function detectPattern(
  bars: Bar[],
): { name: string; side: "long" | "short" } | null {
  if (bars.length < 3) return null;
  const c = bars[bars.length - 1]!;
  const p = bars[bars.length - 2]!;
  const range = c.h - c.l;
  if (range <= 0) return null;
  const body = Math.abs(c.c - c.o);
  const lowerWick = Math.min(c.o, c.c) - c.l;
  const upperWick = c.h - Math.max(c.o, c.c);
  const prevBody = Math.abs(p.c - p.o);

  // Pin bar: long rejection wick, small body, close back inside the bar.
  if (body <= range * 0.35 && lowerWick >= body * 2 && lowerWick >= range * 0.5) {
    return { name: "Bullish pin bar", side: "long" };
  }
  if (body <= range * 0.35 && upperWick >= body * 2 && upperWick >= range * 0.5) {
    return { name: "Bearish pin bar", side: "short" };
  }
  // Engulfing bar.
  if (prevBody > 0 && body > prevBody && c.c > c.o && p.c < p.o && c.c >= p.o && c.o <= p.c) {
    return { name: "Bullish engulfing bar", side: "long" };
  }
  if (prevBody > 0 && body > prevBody && c.c < c.o && p.c > p.o && c.o >= p.c && c.c <= p.o) {
    return { name: "Bearish engulfing bar", side: "short" };
  }
  // Inside bar — breakout watch.
  if (c.h <= p.h && c.l >= p.l) {
    return { name: "Inside bar — breakout watch", side: c.c >= c.o ? "long" : "short" };
  }
  return null;
}

async function fetchSeries(providerSymbol: string, apiKey: string): Promise<Bar[]> {
  const url =
    "https://api.twelvedata.com/time_series" +
    `?symbol=${encodeURIComponent(providerSymbol)}&interval=15min&outputsize=80&timezone=UTC&apikey=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Provider returned HTTP ${res.status}`);
  const json = (await res.json()) as {
    status?: string;
    message?: string;
    values?: Array<Record<string, string>>;
  };
  if (json.status === "error" || !Array.isArray(json.values)) {
    throw new Error(json.message ?? "Provider error");
  }
  return json.values
    .map((v) => ({
      t: v["datetime"] ?? "",
      o: Number(v["open"]),
      h: Number(v["high"]),
      l: Number(v["low"]),
      c: Number(v["close"]),
    }))
    .reverse();
}

function buildSignal(symbol: string, meta: { label: string }, bars: Bar[]): InstrumentSignal {
  const last = bars[bars.length - 1]!;
  const prev = bars[bars.length - 2] ?? last;
  const closes = bars.map((b) => b.c);
  const ema20 = emaSeries(closes, 20);
  const ema50 = emaSeries(closes, 50);
  const fast = ema20[ema20.length - 1] ?? last.c;
  const slow = ema50[ema50.length - 1] ?? last.c;
  const spread = Math.abs(fast - slow) / (slow || 1);
  const trend: SignalTrend =
    spread < 0.0004 ? "neutral" : fast > slow ? "bullish" : "bearish";

  const changePercent =
    prev.c > 0 ? Number((((last.c - prev.c) / prev.c) * 100).toFixed(2)) : null;
  const pattern = detectPattern(bars);
  const atr = averageTrueRange(bars);

  const trendMatchesPattern =
    pattern !== null && (pattern.side === "long" ? trend === "bullish" : trend === "bearish");
  const aligned = pattern !== null && (trend === "neutral" || trendMatchesPattern);
  const side: SignalSide = aligned ? (pattern!.side as SignalSide) : "none";

  let entry: number | null = null;
  let stop: number | null = null;
  let target: number | null = null;
  if (aligned && atr > 0) {
    entry = last.c;
    stop = side === "long" ? Math.min(last.l, prev.l) - atr * 0.1 : Math.max(last.h, prev.h) + atr * 0.1;
    const risk = Math.abs(entry - stop);
    target = side === "long" ? entry + risk * 2 : entry - risk * 2;
  }

  const baseReason = aligned
    ? `${pattern!.name} on the 15-minute chart, agreeing with the ${trend} trend from the 20/50 EMAs.`
    : pattern
      ? `${pattern!.name} showing, but it fights the ${trend} trend — wait for agreement.`
      : `No textbook pattern on the latest 15-minute candle; trend reads ${trend}.`;
  const reason =
    symbol === "NAS100"
      ? `${baseReason} Prices are the QQQ ETF, not your NAS100 quote — size the trade from the percentage distance in the risk planner, not these raw levels.`
      : baseReason;

  return {
    symbol,
    label: meta.label,
    price: last.c,
    changePercent,
    trend,
    pattern: pattern?.name ?? null,
    side,
    entry,
    stop,
    target,
    atr: atr > 0 ? atr : null,
    reason,
    asOf: last.t,
  };
}

let cache: { at: number; result: SignalsResult } | null = null;
const CACHE_MS = 60_000;

export const getSignals = createServerFn({ method: "GET" }).handler(
  async (): Promise<SignalsResult> => {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.result;

    const apiKey = process.env["TWELVEDATA_API_KEY"];
    if (!apiKey) {
      return {
        available: false,
        reason:
          "Price data key not configured yet — computed signals switch on the moment it is added.",
        signals: [],
      };
    }

    const entries = Object.entries(PROVIDER_SYMBOLS);
    const settled = await Promise.allSettled(
      entries.map(([, meta]) => fetchSeries(meta.provider, apiKey)),
    );

    const signals = settled.map((outcome, i) => {
      const [symbol, meta] = entries[i]!;
      if (outcome.status !== "fulfilled" || outcome.value.length < 5) {
        return {
          symbol,
          label: meta.label,
          price: null,
          changePercent: null,
          trend: "neutral",
          pattern: null,
          side: "none",
          entry: null,
          stop: null,
          target: null,
          atr: null,
          reason:
            "Live data unavailable for this instrument right now — check the key's plan coverage.",
          asOf: null,
        } satisfies InstrumentSignal;
      }
      return buildSignal(symbol, meta, outcome.value);
    });

    const result: SignalsResult = { available: true, reason: null, signals };
    cache = { at: Date.now(), result };
    return result;
  },
);
