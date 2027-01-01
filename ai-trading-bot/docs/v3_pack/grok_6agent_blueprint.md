# Grok 6-Agent Trading System — Technical Blueprint (source guide)

> Transcription of `GrokAITradingBotSetupGuide.pdf` (5 pages; file moved before hashing). This is the **source** blueprint — Solana memecoin desk on xAI Grok. The v3.0 pack adapts it to ThinkMarkets CFDs (see `preregistration_v1_3.md`). Ported literally in `src/trading_team/solana_desk/`.

Reported equity curve: $280 → $3,412 overnight (~8.5 hrs) · filter stringency: 1,112+ pairs, 0 trades first 2.5 hrs · sizing 8% max per trade · risk: −6% hard stop / +12% trailing trigger.

## The exact viral master prompt

> "Build me a fully autonomous Solana memecoin trading desk that prioritises capital preservation. Create 6 specialized agents with hard handoffs: SCOUT, FILTER, ANALYST, EXECUTOR, RISK, LOGGER.
>
> Scout scans new pairs on Pump.fun and Raydium in real time. Filter must kill anything that fails: mint not revoked, LP not locked, top 10 holders >20%, volume under $50k last hour, dev wallet connected to previous rugs. Analyst scores every survivor from 0 to 1. Under 0.6 = no trade. Executor can only trade what passed every filter. Maximum 8% of current balance per trade. Never more. Risk sets hard stop at -6% and trails winners only after +12%.
>
> Do not skip any risk management rules. If a condition cannot be verified, reject the token rather than assume it is safe. Log the reason behind every trade and every rejection. Build a clean live terminal with balance, agent activity, and equity curve. Paper first, then live. Run overnight and give me the full recap in the morning."

## The 6-agent pipeline

| # | Agent | Data source | Core logic | Handoff |
|---|---|---|---|---|
| 1 | SCOUT | GeckoTerminal API, Raydium, Pump.fun, DexScreener | Polls newly created liquidity pools and trending 1-hour pools every 60s; extracts mint, pool, base metrics | Raw candidate JSON → FILTER |
| 2 | FILTER | Solana RPC, RugCheck API, Helius / Solana Pulse | Deterministic safety gate. Kills ANY: mint authority enabled, freeze authority enabled, LP locked/burned < 95%, top-10 holders > 20%, 1h volume < $50k, failed honeypot sell simulation | Pass/fail; rejects → LOGGER, survivors → ANALYST |
| 3 | ANALYST | xAI Grok API (grok-3/grok-2) + on-chain feed | Scores survivors 0–1 across pool age, liquidity depth, buy/sell ratio, unique buyers, 1h momentum, X cashtag sentiment | S ≥ 0.60 → EXECUTOR |
| 4 | EXECUTOR | Jupiter v6 Swap API + web3 | Size = 0.08 × current equity; deducts slippage + priority fees; 1 entry per token, no averaging/re-entry | Signed tx hash or paper fill → RISK |
| 5 | RISK | High-frequency price feed + Jupiter | Runs FIRST every cycle; hard stop −6% from entry; once PnL ≥ +12% trailing stop 6% below peak | Market sell on breach; updates equity |
| 6 | LOGGER | PostgreSQL/SQLite + Rich CLI | Records every scan, rejection reason, score breakdown, fill, slippage, equity curve | Morning recap + dashboard |

## Why Grok specifically

- Real-time X/Twitter sentiment access for memecoin momentum.
- Structured JSON scoring via xAI's OpenAI-compatible SDK (`https://api.x.ai/v1`).
- Deterministic checks stay in code — never an LLM — for rug checks.

## Implementation notes (paraphrased)

- Provision: xAI API key, Solana RPC (Helius/QuickNode free tier), DexScreener/GeckoTerminal (no key), dedicated wallet keypair (only after paper testing).
- Filter before the LLM call — saves tokens and removes hallucinated safety checks. RugCheck endpoint: `api.rugcheck.xyz/v1/tokens/{mint}/report`.
- Paper buy deducts ~1.5% simulated slippage and swap fees; live swap via Jupiter v6 Quote & Swap API.

## Critical reality check (from 48-hr replications)

- **$50k volume lag trap** — the filter enters after the parabolic spike, buying early distribution.
- **−6% stop whipsaws** — 8–15% spreads on new pairs trigger immediate stop-outs (−13% to −22% after slippage) within ~15 s on a single tick; use 1-min candle close or TWAP.
- **Bundled insider wallets** — supply split across 50–100 fresh wallets defeats top-10 checks; cluster/bubble-map checks needed before live funds.
