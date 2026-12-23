# Frozen scoring and reviewer identity: operating-carrier qualification

**Scope:** `pilot` source-only engineering, December 22, 2026 Pacific. This is not an independently trained or accepted new model, and no customer or paid source was accessed.

## Confirmed code discrepancy and correction

The original `server/live/normalize.mjs` provider parser has distinct operating `carrier`, marketing carrier, and flight number fields. `buildInput()` freezes `target.carrier` into the score's immutable `input`. However the outcome matching predicate in `server/live/feed.mjs` compared only `flightKey`, departure instant, route and flight text. It did not check the operating-carrier field. The separate frozen advisor capacity duplicate identity similarly excluded carrier. A synthetic same-key/same-schedule status with a changed operating carrier could therefore become a labeled score or eligible review unit. That is not evidence of the original operating service.

The corrected predicates require nonempty string original carrier and exact equality to the source leg's operating carrier for label matching; the advisory duplicate identity also includes original carrier, quarantining contradictory copies. Legacy frozen rows without original carrier **do not acquire inferred identity**. Their outcomes remain unqualified; review capacity still counts their daily slots. Existing timestamp, score hash, route, schedule-version and source receipt checks remain intact.

## Actual changed-code and test matrix

| Path | Change | Evidence scope |
|---|---|---|
| `server/live/feed.mjs` | Exact operating carrier required at grade matching | Offline source-free grade predicate; no provider execution |
| `server/live/frozen-review-capacity.mjs` | Includes operating carrier in the duplicate flight identity | Offline source-free reviewer capacity predicate |
| `tests/live-grading-capture.test.mjs` | Valid matching carrier control; different-carrier and missing-carrier outcomes refused; same-key conflicting peer receipts quarantined | New adversarial synthetic regressions, CI pending at commit |
| Progress and decision records | Permanent explanation with exact parent and customer status | This commit adds a new timestamped immutable checkpoint |

## Impact on model results and customer readiness

No fitted model weights, feature columns, training rows, historical Brier/AUC/AP/ECE, or independently received airline source were changed. This repairs what counts as a legitimately graded flight and defensible advisor review unit, **not** an improvement in predictive accuracy. Previous 21-month recency research was independently completed and documented as mixed/negative; it must not be rerun solely to justify this correction. A true T−2/T−6 evaluation still requires licensed provider receipts, verified original schedule/operating identity, fresh future labels and authorized human-only partner workflow. `customerReady=false`.
