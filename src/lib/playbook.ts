export type Setup = {
  id: string;
  name: string;
  source: string;
  bias: "Reversal" | "Continuation" | "Breakout";
  summary: string;
  conditions: string[];
  entry: string;
  stop: string;
  target: string;
};

/**
 * Setups and rules taken from the two uploaded e-books:
 * "The Candlestick Trading Bible" and the Forex Trading tutorial.
 */
export const SETUPS: Setup[] = [
  {
    id: "pin-bar",
    name: "Pin bar (hammer / shooting star)",
    source: "Candlestick Trading Bible — Pin bar strategies",
    bias: "Reversal",
    summary:
      "A long wick rejecting a level, with a small body at the opposite end. It shows one side tried to push price and failed.",
    conditions: [
      "The wick is at least two thirds of the whole candle",
      "The rejection happens at a support, resistance or supply/demand level",
      "The body closes at the opposite end to the wick",
      "The higher timeframe direction agrees with the pin bar",
      "There is clear space for price to run to the next level",
    ],
    entry: "Enter after the pin bar closes, or on a retrace into 50% of the wick.",
    stop: "Just beyond the tip of the wick.",
    target: "The next support or resistance level, at least twice your risk.",
  },
  {
    id: "engulfing-bar",
    name: "Engulfing bar",
    source: "Candlestick Trading Bible — Engulfing bar strategy",
    bias: "Reversal",
    summary:
      "A candle that completely covers the previous candle's range in the opposite direction — a clean shift in control.",
    conditions: [
      "The candle body engulfs the entire previous candle",
      "It forms at a major supply or demand zone, trendline or moving average",
      "It appears after a push into the level, not in the middle of a range",
      "The reward is at least twice the risk before you place the order",
    ],
    entry: "Enter immediately after the engulfing candle closes.",
    stop: "Below the pattern for a buy, above it for a sell.",
    target: "The next support or resistance level on the chart.",
  },
  {
    id: "inside-bar",
    name: "Inside bar false breakout",
    source: "Candlestick Trading Bible — Inside bar strategy",
    bias: "Breakout",
    summary:
      "A small candle held inside the previous candle's range, then a break that fails and snaps back — a liquidity trap.",
    conditions: [
      "The inside candle sits fully within the previous candle's high and low",
      "The break of the range fails and price closes back inside",
      "It forms at a key level or at a Fibonacci retracement of the last leg",
      "You are trading against the failed break, not with it",
    ],
    entry: "Enter once price closes back inside the mother candle's range.",
    stop: "Beyond the failed breakout wick.",
    target: "The opposite side of the range, then the next level beyond it.",
  },
  {
    id: "morning-evening-star",
    name: "Morning / evening star",
    source: "Candlestick Trading Bible — Three-candle reversals",
    bias: "Reversal",
    summary:
      "Three candles: a strong push, a small indecision candle, then a strong candle back the other way.",
    conditions: [
      "The middle candle has a small body showing indecision",
      "The third candle closes well into the first candle's body",
      "The pattern forms at the end of an extended move",
      "The level it forms at was respected before",
    ],
    entry: "Enter after the third candle closes.",
    stop: "Beyond the low (morning star) or high (evening star) of the pattern.",
    target: "The nearest opposing level, minimum two times risk.",
  },
  {
    id: "tweezers",
    name: "Tweezer tops and bottoms",
    source: "Candlestick Trading Bible — Tweezers",
    bias: "Reversal",
    summary:
      "Two candles with matching highs or matching lows, in opposite colours — price tested the same price twice and stopped.",
    conditions: [
      "Two consecutive candles share almost the same high or low",
      "The candles are opposite colours",
      "The level matches an existing swing high or swing low",
      "Higher timeframe structure supports the turn",
    ],
    entry: "Enter after the second candle closes.",
    stop: "A few points beyond the matching high or low.",
    target: "The next structural level in the trade's direction.",
  },
];

export const MONEY_RULES = [
  {
    rule: "Risk 1% of the account per trade, 2% at the absolute most",
    source: "Forex Trading tutorial — Position sizing",
  },
  {
    rule: "Lot size = risk amount ÷ (stop distance in pips × pip value)",
    source: "Forex Trading tutorial — Position sizing",
  },
  {
    rule: "Skip any setup that cannot pay at least twice what it risks",
    source: "Candlestick Trading Bible — Money management rules",
  },
  {
    rule: "Set the stop and target before entering, then leave them alone",
    source: "Candlestick Trading Bible — Entry and exit strategy",
  },
  {
    rule: "Think in money risked, not pips — and record every trade in the journal",
    source: "Both books",
  },
];
