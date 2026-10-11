# Trading desk

`/desk` (sidebar → *Trading desk*) is the pipeline **Scan → Signals → Plan → Risk → Monitor → Decision**
for NAS100 and XAUUSD. It is decision support: nothing here places an order.

## Who does what

| Role | What actually runs it | AI? |
| --- | --- | --- |
| Researcher | `getSignals` — Twelve Data 15-min bars, EMA 20/50, ATR, candlestick patterns | No |
| News Analyst | News-mode state from the local ICT companion service (`/news-mode`). No headline feed is connected; offline = "unknown", never a guess | No |
| Strategist | `getAiTradePlans` (the AI analyst) | Yes |
| Coder | Offline: the quant toolkit in `quant-guide/` validates strategies before a rule is trusted | — |
| Risk Manager | `src/lib/risk-gate.ts` — deterministic gate | No |
| Boss | `/desk` page: combines stages, logs verdict changes, alerts on transitions | No |

## The one design rule

**The AI proposes; the gate disposes.** `evaluateGate` can only make a verdict *stricter* than the AI's.
An AI "rejected" or "watchlist" stands, and an AI "approved" is downgraded if any check fails or warns.
Do not move risk decisions into a prompt: a model can be talked out of a rule, a function cannot.

Checks: AI verdict, data freshness, coherent levels, AI levels match the engine's computed levels (guards
against invented numbers), reward-to-risk ≥ 2, position size from percentage stop distance (so the QQQ proxy
for NAS100 sizes correctly), volatility (stop vs ATR), trend agreement, risk per trade (1% guideline, 2% cap),
total open risk, drawdown, daily guard, remaining daily loss allowance, news mode.

Verify after any change: `npx tsx scripts/verify-risk-gate.mts` (28 scenarios, exits non-zero on failure).

## Known limits (deliberate, not bugs)

- **Not 24/7.** Scanning and alerts run while the page is open and *Watching* is on. Round-the-clock needs a
  scheduled job (`LOVABLE_CRON_SECRET` / `cron-auth.ts` exist) **and** a delivery channel (Telegram is on the
  roadmap) **and** somewhere to store state. None are set up.
- **Account context is typed in** (balance, open risk, drawdown) and stored in the browser. Daily loss and trade
  limits come from the risk guard and journal. There is no broker connection.
- **Decision log is per-browser** (localStorage), not in the database.
- **Only NAS100 and XAUUSD** are scanned — the instruments in `signals.functions.ts`.
- Backtests of these rules have not been run. Treat approvals as "passes the rules", not "will win".
