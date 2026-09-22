export type MarketSymbol = {
  /** Symbol name used inside the app and by the MT5 service. */
  id: string;
  label: string;
  /** TradingView ticker used by the embedded charts. */
  tv: string;
  description: string;
};

export const MARKET_SYMBOLS: MarketSymbol[] = [
  {
    id: "NAS100",
    label: "NAS100",
    tv: "CAPITALCOM:US100",
    description: "US tech index CFD — fast, news sensitive, best during the New York session.",
  },
  {
    id: "XAUUSD",
    label: "XAUUSD",
    tv: "OANDA:XAUUSD",
    description: "Gold against the US dollar — reacts to rates, risk sentiment and the dollar.",
  },
];

export const WATCHLIST: MarketSymbol[] = [
  ...MARKET_SYMBOLS,
  { id: "EURUSD", label: "EURUSD", tv: "FX:EURUSD", description: "Euro / US dollar." },
  { id: "GBPUSD", label: "GBPUSD", tv: "FX:GBPUSD", description: "Sterling / US dollar." },
  { id: "USDJPY", label: "USDJPY", tv: "FX:USDJPY", description: "US dollar / Japanese yen." },
  { id: "DXY", label: "US Dollar index", tv: "TVC:DXY", description: "Dollar strength gauge." },
];

export function tvTicker(symbol: string): string {
  const found = WATCHLIST.find((item) => item.id.toLowerCase() === symbol.toLowerCase());
  return found?.tv ?? `FX:${symbol.toUpperCase()}`;
}
