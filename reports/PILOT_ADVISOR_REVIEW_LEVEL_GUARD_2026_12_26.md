# Advisor review-level guard — 26 December 2026

Base `d91dbd88b51e97364f24161d7092feb8ecb3f77e`; release remains **LIVE_CUSTOMER_HOLD**. This is an advisor workflow integrity fix, not customer authorization or a model accuracy improvement.

## Reproduced issue and change

The advisor browser makes rules review available only for `act` and `watch`. The server's authenticated POST used the unique current alert, freshness-filtered readback, exact schedule binding and scored-at snapshot, but `matchesAdvisorReview` did not check the current alert level. Executing the old actual helper against an `unscored` fixture and matching snapshot returned true. A crafted request could therefore proceed past the snapshot gate even though the screen would not offer the review. Further checks and the rules engine still applied; this finding does not demonstrate a booking, ticket change, real customer exposure, or a successful end-to-end unauthorized action.

The server's existing snapshot check now also requires the **current** level to be exactly `act` or `watch`. It rejects `normal`, `unscored`, missing and unrecognized values, including when an alert changes level after a review was opened. The existing 409 refresh response handles this case; original alerts are not altered. Existing stale-score and schedule-binding checks remain in place.

| Verification | Result and scope |
|---|---|
| Base reproducer | Old helper accepted a matching unscored snapshot. |
| Node tests | 24/24 focused and 914/914 full local tests passed. New regression covers act/watch and five rejected levels. |
| Actual local HTTP route | Authenticated synthetic fixture POST returned 409 for unscored and normal; act/watch passed this gate and returned 404 at the deliberately absent trip. This checks routing, not a complete ticket-rules result. |
| Hosted parent CI | Exact-base [offline #51959390593](https://github.com/HKcode22/ReplitTranvr/actions/runs/51959390593), [source/label preflight #51959390658](https://github.com/HKcode22/ReplitTranvr/actions/runs/51959390658), and [CatBoost contract #51959390585](https://github.com/HKcode22/ReplitTranvr/actions/runs/51959390585) succeeded. The CatBoost workflow's historical full-fit job was skipped on push; its two synthetic contract jobs passed. New commit CI is pending at authoring. |

No real traveler, paid provider request, source acquisition, production deployment, partner action or new real model fit took place. The previously reported total remains 170 historical fits plus four separate calibrators; synthetic contract fits are not added.

## Model and readiness context

The last completed schedule-clock study compared same-cohort models on 51,878 historical development flights. Static versus clock equal-weight ensemble Brier was 0.021268 versus 0.021938 for cancellation and 0.095159 versus 0.095291 for Material60. At 5,215 review slots, captures were 194 versus 176 of 1,124 cancellations, and 917 versus 910 of 5,584 Material60 events. These exposed retrospective results do not establish live accuracy or justify promotion. See [detailed results](PILOT_SCHEDULE_CLOCK_READBACK_2026_12_26.md).

| Release area | Evidence needed |
|---|---|
| Source and science | Lawful original as-of flight and feature receipts, source rights, and independent prospective outcomes and calibration. |
| Partner | Owner coordinates explicit TravelPlex and traveler permission; Mahid and Almurtada coordinate AeroDataBox acquisition, rights and retention. |
| Operations | Commission and verify hosting, access controls, retention, backup and recovery under approved scope. |
| Decision | Keep customer live use on HOLD until these gates are satisfied; offline synthetic checks do not close them. |

Owner deadlines remain December 27 18:00 PST experiment freeze, December 28 20:00 PST code/evidence freeze and December 28 23:59 PST delivery. No shell action is required for this pushed source change; any owner Replit update must preserve local edits and follow the existing safe sync procedure.
