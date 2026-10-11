export type AgentKind = "rules" | "ai" | "offline" | "you";

export type DeskAgent = {
  id: string;
  name: string;
  role: string;
  how: string;
  kind: AgentKind;
  link?: { to: "/quant-guide" | "/news" | "/analyst" | "/risk" | "/journal"; label: string };
};

/** The six roles of the desk and what actually runs each one in this app. */
export const DESK_AGENTS: DeskAgent[] = [
  {
    id: "researcher",
    name: "Researcher",
    role: "Scans the markets",
    how: "Pulls 15-minute bars for NAS100 (via QQQ) and XAUUSD, reads the 20/50 EMA trend and ATR, and detects pin, engulfing and inside bars. Fixed rules — no AI.",
    kind: "rules",
  },
  {
    id: "news",
    name: "News Analyst",
    role: "Turns events into a go / stand-aside signal",
    how: "Reads news mode from your local ICT companion service (high-impact calendar events). No headline feed is connected, so it reports 'unknown' rather than guessing when the service is offline.",
    kind: "rules",
    link: { to: "/news", label: "News mode" },
  },
  {
    id: "strategist",
    name: "Strategist",
    role: "Writes the trade plan",
    how: "The AI analyst turns each signal into entry, stop, target and reasoning, and proposes a verdict.",
    kind: "ai",
    link: { to: "/analyst", label: "AI analyst" },
  },
  {
    id: "coder",
    name: "Coder",
    role: "Builds and validates the system",
    how: "Not a live agent: strategy code is built and tested offline with the quant toolkit — backtest, leakage critic, deflated Sharpe, walk-forward — before a rule is trusted here.",
    kind: "offline",
    link: { to: "/quant-guide", label: "Quant guide" },
  },
  {
    id: "risk",
    name: "Risk Manager",
    role: "Rejects bad trades",
    how: "A deterministic gate checks 2:1 reward, position size, total exposure, drawdown, volatility, news and the daily loss limit. It can only make a verdict stricter — the AI cannot overrule it.",
    kind: "rules",
    link: { to: "/risk", label: "Position planner" },
  },
  {
    id: "boss",
    name: "Boss",
    role: "Coordinates and decides",
    how: "Combines every stage into APPROVED, WATCHLIST or REJECTED, logs each change and alerts you on transitions. Execution stays with you.",
    kind: "you",
  },
];

export const PIPELINE = [
  { id: "scan", label: "Scan", sub: "Price, trend, ATR" },
  { id: "signals", label: "Signals", sub: "Patterns and levels" },
  { id: "plan", label: "Plan", sub: "Entry, stop, target" },
  { id: "risk", label: "Risk", sub: "Gate checks" },
  { id: "monitor", label: "Monitor", sub: "Watch and alert" },
  { id: "decision", label: "Decision", sub: "Approve, watch, reject" },
] as const;
