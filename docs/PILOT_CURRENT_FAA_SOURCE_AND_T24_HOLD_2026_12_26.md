# Current FAA receipt failure and T24 coverage hold — December 26, 2026

**Status:** research only; customer readiness remains `LIVE_CUSTOMER_HOLD`.

## Current public FAA receipt

The bounded current-source workflow [#51872525110](https://github.com/HKcode22/ReplitTranvr/actions/runs/51872525110) completed successfully at pilot SHA `0bf5606b03ddb33e31ac3e87c9010aa696481a58`. The workflow artifact **17882357841** was downloaded and inspected. Its 834-byte ZIP SHA-256, `055be0b2af9889df0800d77aff2b1bf34e18b23c240c457330581892f78162cb`, matches GitHub's artifact digest.

The manifest records six requests: three bounded attempts for the December 26 UTC list and three for December 25 UTC. All six received HTTP 200, then failed with `TypeError` before an original body could be retained. The old receipt did not record the failure phase. It contains zero retained originals, zero bytes, zero detail pages, zero event rows, and zero plan rows; the parser marked both daily list reads failed and the collection incomplete. This is a real transport/body-processing gap. It does not show that FAA had no advisories. No flight joins or inference occurred.

The source collector now records a bounded failure code and the phase that failed, preserves response HTTP status, and verifies failure counts against the original attempts. A green workflow can therefore expose a source gap while failing closed; workflow success alone is not source success.

## Predeclared T24 source experiment

The earlier T24 separate-horizon run [#51840024204](https://github.com/HKcode22/ReplitTranvr/actions/runs/51840024204) completed its workflow. Artifact **17870311135** was downloaded. Its local ZIP SHA-256 `3bf93f44cb98df97f38c7b2007895227abb9510ad79127a836aac9a73b3df650` matches GitHub's artifact digest.

The report has status `SOURCE_COVERAGE_OR_VARIATION_HOLD_NO_FIT` and `actualModelFitCount: 0`. The six-hub source census has these positive archive rows by fixed chronological role:

| Horizon | Train | Calibration | Development | Admission result |
|---|---:|---:|---:|---|
| T120 | 9,120 | 327 | 3,111 | Meets the 100-row minimum in all three roles |
| T1440 | 355 | 14 | 132 | Held: calibration is below the 100-row minimum |

The fixed T24 experiment requires its source variants to pass the same role coverage and variation gates before any full model fit. It therefore correctly performed zero full fits. The workflow reused pinned public source artifacts, reconstructed a matched cohort of 103,737 changed train rows, 26,126 calibration rows, and 51,878 development rows, and made no new SPC requests. Q2 labels were not used. No model improvement is measured by this run.

## Implementation and test evidence

The collector now preserves the failing phase (`HTTP_RESPONSE`, `BODY_STREAM`, `TEXT_DECODE`, `LOCAL_WRITE`, or `READBACK`) and bounded error category. Readback reconciles per-attempt failures with aggregate counts and rejects forged complete-source flags. New native tests cover retained bytes and tampering, bounded/oversize failures, HTTP failures, and an HTTP-200 body-stream failure. Focused FAA tests passed 4/4; the current local suite passed 882/882. Exact-head GitHub results are pending.

## TravelPlex readiness and deadlines

These source and test results do not close any customer-facing release gate. There are still no qualified current FAA flight joins, authorized original airline schedules/status/aircraft assignments, independent prospective outcome cohort, consented TravelPlex trial, partner acceptance, or approved customer hosting evidence in this work. The model suite remains at 162 previously verified full historical fits plus four separate calibrators; this batch added zero fits and did not promote weights.

- Science freeze: December 27, 2026, 6:00 PM PST.
- Code and evidence freeze: December 28, 2026, 8:00 PM PST.
- Hard customer-readiness delivery target: December 28, 2026, 11:59 PM PST.
- Decision: `LIVE_CUSTOMER_HOLD` until actual external permissions, source rights and prospective customer evidence exist.

The exact work and owner dependencies remain on the [single TravelPlex closeout board](../governance/PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md) and [latest handoff](../checkpoints-progress/LATEST_PILOT_HANDOFF.md).
