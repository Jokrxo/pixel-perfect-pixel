# Phase 2 real-provider shadow cycle (bounded)

Generated: 2027-01-01T16:32:11Z | model: nvidia/nemotron-3.5-lightning-30b-a3b | SHADOW ADVISORY ONLY - not live alpha

- contexts sent: 8 / 8 (cap 8)
- aborted: no
- APPROVE: 3 | VETO: 5 | other: 0
- avg latency: 15.4s
- ledger: +8 rows, +$0.007875 spend this cycle

## Per-call
- signal=ENTER_LONG -> APPROVE: close 4462.595 exceeds 40b high 4075.515, satisfying the long entry condition. (13.6s)
- signal=None -> VETO: Null signal provides no basis for approval. (21.1s)
- signal=None -> VETO: No signal provided for approval. (17.5s)
- signal=ENTER_LONG -> APPROVE: close 4217.975 > 40b high 4075.515 confirms a valid breakout entry. (11.5s)
- signal=None -> VETO - No signal provided (null), trade withheld. (16.8s)
- signal=ENTER_LONG -> APPROVE: close 4211.675 exceeds 40b high 4075.515, confirming valid long breakout. (18.8s)
- signal=None -> VETO - No signal provided. (12.6s)
- signal=None -> VETO: Missing signal for approval (11.6s)
