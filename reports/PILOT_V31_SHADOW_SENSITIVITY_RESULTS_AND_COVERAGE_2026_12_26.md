# V3.1 exact saved-weight sensitivity results and prospective feature census

**UTC:** 2026-12-27T02:58:39.311Z  
**Pacific:** Dec 26, 2026, 6:58:39 PM PST  
**Source:** `3794c95a4df8123d422a41090ad204b46f0c896a`

## Actual CI and scientific findings

[Exact replay #52047320167](https://github.com/HKcode22/ReplitTranvr/actions/runs/52047320167) SUCCESS, 120 real archived parity flight-horizon inputs, 40 per horizon. Actual official V3.1 scorer, all 3 heads. No fits or outcome labels. [Offline #52047320087](https://github.com/HKcode22/ReplitTranvr/actions/runs/52047320087) 943/943, 587 checkpoints; [blind gate #52047320099](https://github.com/HKcode22/ReplitTranvr/actions/runs/52047320099) SUCCESS.

Absolute probability changes vs original V3 are in percentage points (not measured accuracy):

| Horizon | FAA-only Material60 mean/max | Joint missing predecessor-origin + FAA Material60 mean/max | All new inbound missing + FAA Material60 mean/max | Advisor level changes (all inbound missing) |
|---|---|---|---|---|
| 24h | 0.590 / 4.982 | 0.590 / 4.982 | 0.590 / 4.982 | 0/40 |
| 6h | 0.904 / 8.176 | 1.266 / 7.442 | 6.773 / 61.339 | 3/40 |
| 2h | 0.370 / 2.550 | 0.673 / 3.817 | 6.737 / 22.714 | 3/40 |

FAA-only zero advisor-level changes in 120; joint mask one at T2; all new inbound missing six across T6/T2. The latter changes raw Material60 top-four membership by three at T6 and one at T2. No nested risk violations in these tested masks; no guarantee in production. T24 no predecessor-origin dependency, as expected. At each horizon 40/40 archived rows had at least one finite plan value; 39/40 at T2 and T6 had a finite predecessor-origin field. Cancellation mean absolute FAA-only shift: T24 .0688 pp, T6 .0986 pp, T2 .0276 pp. These small-sample archived inputs are not independent, prospective or representative, and have zero actual outcome labels. A large missingness sensitivity is not measured accuracy degradation. It motivates measuring real feature completeness before model comparison, and qualified source supply rather than inventing aircraft values. No additional fit or promotion.

## Actual new code

`server/live/experiment-evidence.mjs` adds aggregate official frozen input census to the read-only --report, per 24/6/2 hours. Counts five V3 numerical inbound and ten predecessor-origin fields at T2/T6, distinguishes observed numeric zero from missing/null/non-finite, counts unexpected finite plan inputs, head-wise explicit vs numeric coverage, unscored advisor receipts and distinct keys. T24 inbound fields marked not applicable. Reports only aggregate counts, not per-flight inputs; no new raw storage, paid calls, experiment restart or provider configuration. Finite source values are not verified source receipts. Denominator is frozen records, not every enrolled or planned flight. New regression authored; exact successor CI pending.

## Team handoff

Existing V3.1 shadow runtime unchanged, Mahid owns actual run and grading. No need to interrupt an active experiment to use a reporting enhancement. When a compatible local checkout is safe, run `node scripts/live-experiment.mjs --report` to inspect actual score-chain-verified outcomes and `officialFrozenInputCoverage`. Actual customer authorization, partner commissioning, qualified original source chronology, independent prospective outcome and blind-month approval remain outstanding. LIVE_CUSTOMER_HOLD. 
