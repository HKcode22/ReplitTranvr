# As-of operating status: a stale board is not an observed 15-minute departure delay

**Scope:** existing pilot Mahid/Almurtada V2/V3 receiver-based flight/airport features, no model weight replacement or data purchase.

The pre-existing `depStateAt` and `arrStateAt` inspected a source row that had arrived before cutoff, then inferred "still not departed" or "still not landed" from the difference **between prediction time and schedule**, even if the row had been received *before* scheduled departure. That is a stale-data false positive, not an observed delay.

Concrete adversarial example: a flight scheduled 15:10 was first seen as Scheduled at 15:00 and never observed again. At a 16:10 prediction, the old code marked it "departure 15+ late" and "arrival 15+ late" from the passage of time alone. The provider never said it was late. The new code marks the state **unknown** until a source receiver receipt at least 15 minutes after its schedule actually contains a still-open status, or until an authentic departed/arrived event clock was already seen.

It also rejects an `actDep` / `actArr` in the response that occurred *after* the response's first-seen time; a departed/arrived status without an observed event clock cannot determine exact 15-minute punctuality. Valid original observed actual events remain scored, and witnessed cancellations/diversions remain adverse. Scheduled airport bank counts remain available: uncertain rows are excluded only from *observed bad-rate denominators*, not deleted as a flight schedule.

`tests/live-stale-source-state.test.mjs` adds real adversarial source-time regressions and `tests/live-asof-feature-visibility.test.mjs` replaces a previous false-positive assumption. Expected effect on saved peer V3 model input: some previously nonzero operational disruption indicators become unknown rather than invented. **No new AUC/recall gain or production readiness is asserted**; a genuine T−2 independently received dataset is still required to quantify predictive value.

This change does not touch the separate active 21-month BTS source download/four fit pipeline, `main`, UV022, original teammate weights, or paid customer data.

## Exact-head test repair evidence

[First original source-fix CI #51271776799](https://github.com/HKcode22/ReplitTranvr/actions/runs/51271776799) failed one outdated assertion from 1970 `seenAt:0`, falsely treating a 2026 delay as already observed. Corrected `tests/live-feed.test.mjs` to verify unknown under stale evidence, and actual lateness only when a post-schedule 15-minute source observation existed. The five new adversarial tests and other original tests were not suppressed. The failed run remains visible; next exact-head CI is required.
