# v3.0 Pack — ThinkMarkets 6-Agent Desk

Operator-supplied Phase 0 pack (received 2027-01-01). Transcribed to
markdown for diffability; original files were in `~/Downloads` (moved by
operator after ingestion).

| File here | Source | Source SHA-256 |
|---|---|---|
| `integration_note_v3.md` | Devin_Integration_Note_v3.html | eaf171c02601affec8e59938d8681a72420725127c41de6568f474e7471f0af5 |
| `build_runbook_phase1_2.md` | Devin_Build_Runbook_Phase1-2.html | 97170c912a16b8c99c20c0603dcde77671f6e258dd88c67ccadf2dacca5c308c |
| `calibration_brief.md` | Trading_History_Calibration_Brief.html | 84a69dcd40d8f1a6f87b8037f348bb460a616b7b78bd698dad3206e3c42adbb5 |
| `preregistration_v1_3.md` | Phase0_PreRegistration_v1.3.html | c0967ce20a45e8ce5811705cda328e0996b54d1b656e00d8754889ba30456b26 |
| `preregistration_v1_3.LOCK.txt` | Phase0_PreRegistration_v1.3.LOCK.txt | 89e35ec9ae6909cde064edb305f040af3408b85c2f71f9a15b9db6947354488e |
| `grok_6agent_blueprint.md` | GrokAITradingBotSetupGuide.pdf | (file moved before hashing; content transcribed at ingestion) |

## Status

- Pre-registration **v1.3 is PROPOSED, not locked**. §4c is TO FILL from
  the ThinkMarkets statement; the lock becomes effective only on operator
  confirmation. The LOCK.txt hash (`9caaa814…`) refers to the operator's
  original `Phase0_PreRegistration_v1.3.md`, not this transcription.
- Per the spec's own ordering: Phase 1 build under v3.0 starts only after
  the v1.3 lock. Code changes are therefore limited to readiness
  scaffolding and documentation until then.
- Relationship to `src/trading_team/solana_desk/`: that package is the
  literal port of the source blueprint (Solana memecoins: DexScreener /
  RugCheck / xAI-style analyst). The v3.0 pack is the **ThinkMarkets CFD
  edition** of the same six-stage architecture — SOL/USD, Binance klines
  for signals, F1–F10 deterministic gate, NVIDIA analyst, execution-ticket
  model. Different instrument and venue; they coexist deliberately.

## What supersedes what (from the integration note)

v3.0 + prereg v1.3 supersede v2.2 on: agent roster, pipeline stages and
handoffs, the deterministic filter gate (F1–F10), analyst scoring,
sizing/stop/trail thresholds, and the paper gate.

v2.2 stays in force: broker determination appendix, no unattended
execution, execution-ticket lifecycle, mandatory broker-side stop,
fail-closed design, deterministic protective path, risk-of-ruin §16,
spend ledger, phase discipline.

One architecture, not two: Coordinator → pipeline orchestrator;
Market Analyst → ANALYST (NVIDIA, the only LLM call); Red-Team Reviewer →
FILTER (F1–F10) + RISK.

## Open reconciliations (see INTEGRATION_REPORT.md)

- XAUUSD Donchian forward test (v5, clock started 2026-12-31) is a
  separate locked track — the v3.0 desk universe is SOL/USD. Both tracks
  stand; neither mutates the other's lock.
- F1–F10 reason codes are referenced but not enumerated in this pack —
  definitions must come from build prompt v3.0 (not yet received).
- §4c calibration awaits the ThinkMarkets statement export — same drop
  as the pending `data/forward_test/imports/` watcher.

## Updates since initial ingest (2027-01-02)

- `section_4c_calibration.md` — §4c draft-filled from `imports/trade_reports_2027-01-02.csv` (41 trades, ZAR, 2026-12-24→30). Commission=0 confirmed; SOLUSD swaps observed (−0.22 ZAR/100qty/night); SOLUSD instrument-info still needed for bounded-loss. **v1.3 remains PROPOSED.**
- `live_cutover_checklist.md` — adapter audit (no order paths exist; adapter module is the missing build) + `live_preflight` gate (5 items, NO-GO today) + cutover steps.
- `reports/statement_calibration_20270102.md` — machine summary of the statement.
- F1–F10 still undefined — build prompt v3.0 not yet supplied. Required to implement FILTER codes: the enumerated code list (condition → code → reject/skip semantics) and the gate ordering. Do NOT invent.
