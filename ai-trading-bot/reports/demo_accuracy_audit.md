# Demo-vs-v5 accuracy audit (forward-test reconciliation)

Generated: 2027-01-01T16:58:16+00:00 | baseline: prereg v5 (+0.112R, PF 1.226, 5.8% maxDD, 20pt spread, $0 comm, swaps -12.6/-4.6)

## Observed stream metrics
- FILL_CONFIRMED: 0 | SIGNAL: 0 | signal-to-fill parity: None
- SKIPPED: 0 (below_min_lot 0) | skip share: None vs bands {'1.5x_atr': 0.012, '2.0x_atr': 0.021}
- slippage observed: [] (v5 assumed 1.0pt)
- spreads observed: [] (peak assumed 21pt) | rollover-window rows: 0 over-peak: 0
- UNPROTECTED fills: 0

## Advisory stream (separate log)
- ADVISORY rows: 50 (stub 40 | real-provider 10, valid 8)
- ADVISORY_ERROR: 4 | NO_TRADE: 1 | ADVISORY_REFUSED: 0

## Live-migration gate
- FILL_CONFIRMED >= 10: FAIL
- UNPROTECTED == 0 (with fills present): FAIL
- rollover spreads reconciled vs 21pt peak: FAIL
- real (non-stub) advisory quality evaluated (>=5 valid rows): PASS
- **GATE VERDICT: NO-GO / PENDING**

## Non-equivalence disclaimer
- A 1-call smoke pass proves CONNECTIVITY ONLY — not advisory
  accuracy, not demo accuracy, not live-migration readiness.
- App-side $5/day + $25/phase caps do NOT replace upstream NVIDIA
  billing limits, D-03 key revocation, or separate live
  ThinkMarkets contract/commission verification.
- A zero-fill log is a blank test — nothing is proven yet.
