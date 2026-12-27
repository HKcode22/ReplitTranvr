# Combined model v3.1: v3 plus the FAA plan-conflict rule

v3.1 is the combined v3 recipe retrained with one change taken from Hamza's research
(`scripts/pilot_faa_plan_conflict_models.py`): when one FAA planning signature lists the same
airport at more than one level, the plan level for that airport is unknown, so `z_o_plan` and
`z_d_plan` are null instead of a picked value. The round-4 comparison
([research/round4-comparison.md](round4-comparison.md)) found this the one part of Hamza's newer models
worth adding to the combined model.

Folder: `models/combined/v3.1/` (new). v1, v2 and v3 are unchanged and stay loadable.

## What changed

- Conflicts found in the FAA plan history: 7,329 signature × airport pairs.
- Flights whose plan input became null at 2 h: 399,327 origin and 433,235 destination rows
  of 12.9M; at 6 h: 493,886 and 504,246.
- Training window, calibration month, heads, learner and settings match v3 production
  (train Oct 2025 to Aug 2026, isotonic calibration Sep 2026, LightGBM, 2M fit rows).
- 24 h is retrained (v3 reused the v2 24 h weights) with the same inputs as v2 24 h plus the
  corrected plan levels and no inputs tied to the exact plane.
- `support.json.gz` holds the same content as v1 to v3, recompressed so the duplicate-blob
  audit in `scripts/pilot-round-lineage.mjs` stays unchanged.

## Practice checks (top-10% hit rate, delay head, blank-tail flights removed)

| Check | v3 | v3.1 |
|---|---|---|
| 2 h, Sep 2026 | 88.64% | 88.60% |
| 2 h, Jul 2025 | 95.31% | 95.42% |
| 2 h, Jan 2026 | 91.57% | 91.53% |
| 6 h, Sep 2026 | 73.34% | 73.46% |
| 24 h, Sep 2026 | 56.72% (v2) | 56.79% |

The score stays the same. The point of the change is that the plan input no longer uses a
level the FAA record leaves unclear at prediction time.

## Checks

- `tests/combined-disruption-model-v31.test.mjs`: loads all horizons and heads, 24 h leaves out
  exact-plane inputs, Node scorer matches the Python models within 1e-6 on 360 real flights
  (9 sets of 40), 2 h and 6 h use the inbound-plane inputs, v3 still loads.
- Production predictions for Oct 2026 were saved blind and hashed; no score on Oct 2026 or on
  Hamza's Apr to Jun 2026 holdout was read.
