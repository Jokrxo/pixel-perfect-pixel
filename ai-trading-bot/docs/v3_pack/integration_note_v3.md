# Devin integration note — merge v3.0 into the current build

> Transcription of `Devin_Integration_Note_v3.html` (sha256 eaf171c0…f1f0af5).

## What exists in your session now

You are mid-build against **prompt v2.2** (agent roster: Coordinator, Market Analyst, Red-Team Reviewer; execution-ticket model; ThinkMarkets constraints).

## What is new

- **Build prompt v3.0** — the 6-agent pipeline (SCOUT → FILTER → ANALYST → EXECUTOR → RISK → LOGGER), ThinkMarkets CFD edition.
- **Phase 0 pre-registration v1.3** — fills Appendix B: the hypothesis, all 13 thresholds, the three-stage gate ladder (Stage A live pilot from lock, ≤ 8 tickets at minimum volume → Stage B pilot gate unlocks the 8% cap → Stage C confirmation gate unlocks scale) and the §4c calibration table (cost model and contract facts from your ThinkMarkets statement — calibration only, never evidence).
- **Analyst LLM provider note — NVIDIA API** — the ANALYST calls NVIDIA's OpenAI-compatible endpoint (`llm_on`), not xAI Grok; X sentiment is dropped.
- **Devin build runbook** — the 14-point audit and the forward-paper/stage protocol.

## Merge rules (in precedence order)

1. **v3.0 + pre-registration v1.3 supersede v2.2** on: agent roster, pipeline stages and handoffs, the deterministic filter gate (F1–F10), analyst scoring, sizing/stop/trail thresholds, and the paper gate.
2. **Everything in v2.2 stays in force unchanged:** broker determination appendix; no unattended execution; the execution-ticket lifecycle; mandatory broker-side stop; fail-closed; deterministic protective path; risk-of-ruin §16; spend ledger; phase discipline.
3. **One architecture, not two.** Retire the v2.2 three-agent roster and re-express the same code as the six-stage pipeline:
   - Coordinator → pipeline orchestrator / state machine (stages SCOUT, FILTER, EXECUTOR, RISK, LOGGER)
   - Market Analyst → ANALYST (LLM call via the NVIDIA API — see the analyst note) — the ONLY agent with an LLM call
   - Red-Team Reviewer → deterministic FILTER gate (F1–F10) + RISK checks
   - Rename modules accordingly; leave no duplicate logic behind.
4. **Thresholds only from pre-registration v1.3** (the 13 numbered blanks; the §4c cost floor comes from the statement). Replace any placeholder thresholds. Missing number or conflict → stop and report; never invent.
5. **Re-baseline the phase gates:** Phase 1 acceptance = the 14-point audit checklist in the runbook; Stage gates = blank #13 (the stage ladder) of the pre-registration.
6. **Do not restart accepted phases.** Re-open only the specific affected parts.

## Required report back (one page)

1. Phase you are in now and what has passed.
2. Integration diff: what you kept and what you replaced, module by module.
3. Status of each of the 14 Phase 1 audit points.
4. Any conflicts you could not resolve from the documents.

Then continue from the current phase.

*(ThinkMarkets 6-Agent Desk — Phase 0 pack · companion to build prompt v3.0)*
