# Pilot — Mahid's four requests: actual source map and verified experiment readback

**UTC:** 2026-12-27T02:51:13.930Z  
**Pacific:** Dec 26, 2026, 6:51:13 PM PST  
**Exact inspected parent:** `93a5642a3d7dc1dfb39cee9a0d627d51160bafea`

## Where the executable code lives

The previous top-level handoff still described V3.1 as a draft. That was stale: four implementation commits already exist on pilot, including the official shadow pin and actual feed/supervisor, signed blind-month gate, inline rebooking and agency intake. The parent source inspection and exact CI are current. These links point at immutable exact-parent code, not a plan.

| Requirement | Source and lines at inspected parent | Implementation commit |
|---|---|---|
| V3.1 selection and pin | [server/live/scoring.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/live/scoring.mjs#L24-L95) | [0f622ff](https://github.com/HKcode22/ReplitTranvr/commit/0f622ff) |
| FAA null policy at score | [server/live/scoring.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/live/scoring.mjs#L161-L174) | [0f622ff](https://github.com/HKcode22/ReplitTranvr/commit/0f622ff) |
| Clock-bound inbound numerical inputs | [server/live/inputs.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/live/inputs.mjs#L106-L135) | [0f622ff](https://github.com/HKcode22/ReplitTranvr/commit/0f622ff) |
| Feed and freeze | [server/live/feed.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/live/feed.mjs#L271-L289) | [0f622ff](https://github.com/HKcode22/ReplitTranvr/commit/0f622ff) |
| Supervisor binding and receipt | [scripts/live-experiment.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/scripts/live-experiment.mjs#L121-L202) | [0f622ff](https://github.com/HKcode22/ReplitTranvr/commit/0f622ff) |
| Signed blind-month evaluation | [server/ml/combined/promotion-gate.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/ml/combined/promotion-gate.mjs#L96-L139) | [7c53b17](https://github.com/HKcode22/ReplitTranvr/commit/7c53b17) |
| Future release check | [scripts/pilot-blind-month-gate.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/scripts/pilot-blind-month-gate.mjs#L1-L43) | [7c53b17](https://github.com/HKcode22/ReplitTranvr/commit/7c53b17) |
| Inline rebooking options | [server/live/advisor.js](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/live/advisor.js#L25-L116) | [93a5642](https://github.com/HKcode22/ReplitTranvr/commit/93a5642) |
| Private rebooking API | [server/advisor-server.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/advisor-server.mjs#L70-L100) | [8dcee20](https://github.com/HKcode22/ReplitTranvr/commit/8dcee20) |
| TravelPlex mailbox settings | [server/booking/mailbox/intake.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/server/booking/mailbox/intake.mjs#L34-L55) | [8dcee20](https://github.com/HKcode22/ReplitTranvr/commit/8dcee20) |
| Mailbox local-only preflight | [scripts/read-booking-mailbox.mjs](https://github.com/HKcode22/ReplitTranvr/blob/93a5642a3d7dc1dfb39cee9a0d627d51160bafea/scripts/read-booking-mailbox.mjs#L24-L34) | [8dcee20](https://github.com/HKcode22/ReplitTranvr/commit/8dcee20) |

Actual saved weights: `models/combined/v3`; policy `travnr-combined-v3.1-faa-plan`; artifact set SHA256 `49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693`. No new weights. The runtime intentionally withholds all three ambiguous FAA plan fields because complete original posting chronology has not been commissioned; the research adapter can admit qualified evidence but is not the live parser. T24 inherited V2-derived heads, numerical V3 inbound subset at later horizons. No claims of full archived-feature parity.

## New code in this checkpoint

`server/live/experiment-evidence.mjs` and `scripts/live-experiment.mjs --report` now verify the exact captured frozen score-chain bytes, require an unchanged committed head during readback, validate receipt identities, use existing exact frozen-score/grade recovery contracts without mutating disk, quarantine orphan/mismatched/contradictory grades, ignore the stale cached grade summary, preserve pending and censored frozen denominators, withhold pooled accuracy unless all frozen rows match the persisted experiment model, and report separate identity partitions and fixed frozen-review capacity. Missing receipts are not negative labels. A concurrent append/head transition refuses report; retry after cycle. This is local descriptive receipt validation, not independent outcome truth, not an all-enrolled denominator, and no provider acquisition, storage retention or launch changes. Four adversarial offline tests authored for valid/pending receipt, mismatches/orphans/contradiction, tampered chain/mixed version and empty store. Exact successor CI pending.

## Verified previous CI

- [Offline #52043805585](https://github.com/HKcode22/ReplitTranvr/actions/runs/52043805585): 938/938 passed.
- [Zero-paid V3.1 #52043805643](https://github.com/HKcode22/ReplitTranvr/actions/runs/52043805643): 35/35 passed; one synthetic frozen score and verified chain, paid run refused, zero real flight rows, zero provider paid calls, mailbox not accessed.
- [Blind-month #52043805554](https://github.com/HKcode22/ReplitTranvr/actions/runs/52043805554), [team booking #52043805553](https://github.com/HKcode22/ReplitTranvr/actions/runs/52043805553), [preview #52043805559](https://github.com/HKcode22/ReplitTranvr/actions/runs/52043805559): SUCCESS.

## Current team and product boundaries

Mahid controls Replit, actual locks, budget, rights and the eight-day test. First read-only dry-run and --check; if already running do not republish just to get this reporting enhancement. A separately authorized clean checkout can read the existing compatible local evidence using --report; no new provider calls. Future model promotion requires signed blind-month win and admin-required GitHub check, independent review key; no actual promotion evidence. Rebooking is authorized human-GDS option entry and rules review, not a native inventory search or reservation API. TravelPlex copy-to agency mailbox software exists; actual partner authorization, sender setup, mailbox provisioning, real formats, acceptance outstanding. Independent original T-minus parity and prospective accuracy outstanding. Deadline Dec 27 18:00 PST science freeze; Dec 28 20:00 code/evidence freeze; Dec 28 23:59 delivery. Eight-day results cannot mature by delivery. LIVE_CUSTOMER_HOLD. No new historical fits in this batch; preserve earlier model research. 
