# UV022 checkpoint 358 — coverage counts (item 212): function built, exporter join missing

Written: 2027-01-01 21:45 Pacific. Work tree on top of `36ba6f9cd`. **Uncommitted on purpose**: the 3 AM release pin is `36ba6f9cd` and its CI is queued (runs 53253228604, 53253228609). Committing now would move HEAD and stop the waiter.

## Built
- `coverageCounts(rows, fields)` in `scripts/uv022-coverage-counts.mjs`. Counts records, labelled and excluded by any grouping. Missing fields are shown as `UNKNOWN`, never dropped. Test: `tests/uv022-coverage-counts.test.mjs` (1 pass).

## Found: the exporter cannot report region, airport class or treatment yet
- `scripts/uv022-phase7b-dataset.mjs` builds each row with `releaseRowId, horizon, split, studyDay (cohortBucket+1), qualityFlags, features, label`. No slot, region, airport class, crossover or treatment field exists anywhere in the Phase 7B scripts.
- The planned slot does exist in the committed day plans: each template has `slot` (HUB, MID_A, MID_B, REGIONAL) and a `queryKey` such as `p6.d2.HUB.T-24h.s1.p1.r1`.
- Join needed: task record → its plan `queryKey` → template `slot` → airport (from the plan) → region (from the rotation table). The task record must carry the queryKey; this is not verified yet.

## Status of item 212
Open. Next step is to confirm the task record carries the queryKey, then add the join to the exporter (a code change that needs a release). Do not infer region from the airport code alone: the rotation table is the authority.

## Not done
- No release change. No production change. No database change.
- CI on `36ba6f9cd` still queued at the time of writing; the release waiter will not release until both runs are green.
