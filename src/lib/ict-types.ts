export type Bias = "Bullish" | "Bearish" | "Neutral";
export type Phase = "Accumulation" | "Manipulation" | "Expansion";

export type Level = {
  direction?: "bullish" | "bearish";
  kind?: string;
  low?: number;
  high?: number;
  price?: number;
  time: string;
};

export type PhaseState = {
  phase: Phase;
  direction: "bullish" | "bearish" | "neutral";
  range_high: number;
  range_low: number;
  range_size: number;
  expanding: boolean;
  as_of: string;
};

export type SymbolState = {
  symbol: string;
  bias: Bias;
  confidence: number;
  reasons: string[];
  price: number;
  phase: PhaseState;
  news_mode: boolean;
  levels: {
    fair_value_gaps: Level[];
    order_blocks: Level[];
    liquidity: Level[];
  };
};

export type NewsEvent = {
  name: string;
  impact: string;
  time: string;
  minutes_away: number;
};

export type NewsState = {
  news_mode: boolean;
  window_minutes: number;
  triggered_by: NewsEvent | null;
  upcoming: NewsEvent[];
};

export type BiasResponse = {
  symbols: Record<string, SymbolState>;
  news_mode: boolean;
};

const demoLevels = (base: number) => ({
  fair_value_gaps: [
    { direction: "bullish" as const, low: base * 0.996, high: base * 0.998, time: "2026-09-16T07:15:00Z" },
    { direction: "bearish" as const, low: base * 1.004, high: base * 1.007, time: "2026-09-16T05:45:00Z" },
  ],
  order_blocks: [
    { direction: "bullish" as const, low: base * 0.988, high: base * 0.992, time: "2026-09-12T00:00:00Z" },
    { direction: "bearish" as const, low: base * 1.014, high: base * 1.019, time: "2026-09-09T00:00:00Z" },
  ],
  liquidity: [
    { kind: "swing_high", price: base * 1.021, time: "2026-09-11T00:00:00Z" },
    { kind: "swing_low", price: base * 0.981, time: "2026-09-08T00:00:00Z" },
    { kind: "swing_high", price: base * 1.012, time: "2026-09-15T00:00:00Z" },
  ],
});

export const DEMO_BIAS: BiasResponse = {
  news_mode: false,
  symbols: {
    NAS100: {
      symbol: "NAS100",
      bias: "Bullish",
      confidence: 0.75,
      reasons: [
        "Weekly trading above its 20-period average",
        "Daily made a fresh high",
        "Daily trading above its 20-period average",
      ],
      price: 24186.5,
      news_mode: false,
      phase: {
        phase: "Expansion",
        direction: "bullish",
        range_high: 24210.2,
        range_low: 24098.4,
        range_size: 111.8,
        expanding: true,
        as_of: "2026-09-16T08:45:00Z",
      },
      levels: demoLevels(24186.5),
    },
    XAUUSD: {
      symbol: "XAUUSD",
      bias: "Bearish",
      confidence: 0.5,
      reasons: [
        "Weekly trading below its 20-period average",
        "Daily made a fresh low",
      ],
      price: 3612.44,
      news_mode: false,
      phase: {
        phase: "Manipulation",
        direction: "bearish",
        range_high: 3624.1,
        range_low: 3601.8,
        range_size: 22.3,
        expanding: false,
        as_of: "2026-09-16T08:45:00Z",
      },
      levels: demoLevels(3612.44),
    },
  },
};

export const DEMO_NEWS: NewsState = {
  news_mode: false,
  window_minutes: 60,
  triggered_by: null,
  upcoming: [
    { name: "FOMC Rate Decision", impact: "high", time: "2026-09-16T18:00:00Z", minutes_away: 540 },
    { name: "US Jobless Claims", impact: "medium", time: "2026-09-17T12:30:00Z", minutes_away: 1650 },
  ],
};
