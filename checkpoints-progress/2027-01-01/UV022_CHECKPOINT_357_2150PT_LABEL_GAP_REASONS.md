# UV022 checkpoint 357 — label-gap reasons (211), multi-horizon design note (210), release decision

Written: 2027-01-01 21:50 Pacific. Work tree on top of `589f3ec7a`. **Uncommitted on purpose** (see Release decision).

## What was built
- `labelGapReasons(rows)` in `scripts/uv022-phase7b-missing-labels.mjs`. Each row gets one reason the row itself can show: `INVALID_EVIDENCE`, `SEALED_TEST_NOT_READ`, `DESIGN_HORIZON_NOT_LABELLED` (24-hour and 90-minute rows), `LABELLED`, or `NO_OUTCOME_STORED_CAUSE_NEEDS_OUTCOME_TABLES`. Counts are grouped by horizon, split and reason. Sealed test rows are counted and never read.
- `missingLabelReport` now includes the counts as `labelGaps`.
- Test added in `tests/uv022-phase7b-missing-labels.test.mjs`.

## Checks (written, tested locally; not deployed)
- Node: 1844 tests, 1833 pass, 0 fail, 11 skipped.
- Python training tests pass. Governance verify passes.

## Multi-horizon design note (item 210)
`checkpoints-progress/UV022_MULTI_HORIZON_LABEL_DESIGN.md`. Three options, A–C. Recommendation: C for Cycle 2 (use T24 and T90 as features, not labels; no change to the signed policy), A for Cycle 3 (physical-outcome target signed by Feb 14). Owner picks before Cycle 3. No Cycle 2 change made.

## Not done
- "No outcome stored" is not yet split into acquisition failure, elapsed association window and not yet due. That needs the outcome tables (item 211 stays open).
- Item 212 (coverage by region, airport class, treatment): the Phase 7B dataset rows carry `studyDay` but no region, airport class or treatment column. The exporter needs those columns first.

## Release decision
The 3 AM Jan 2 (Pacific) release waiter is pinned to `589f3ec7a` and refuses if HEAD moves. That commit holds the POST repair (CI green at `9a8c2c2c6`) plus checklist items 206–213 and checkpoint 356. This change is Phase 7B analysis only and does not affect collection, so it is held for the next release window and its own CI.
