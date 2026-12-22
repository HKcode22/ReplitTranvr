# Fixed training-only source dropout — December 22

## Research question

The original 64 candidate experiment showed that archived TAF removal often worsened probability error and that switching to static fallback sometimes lost important advisor catches. Can we instead teach a joint model during fitting to handle missing source families?

## Fixed protocol

Use the existing April 2026 original 14,764-flight cohort, same Apr1–4 train, Apr5 validation, exposed Apr6–7 evaluation. For each target (cancellation and material60) and horizon (2 and 6 hours), compare the original joint regularized LightGBM to one additional fit with **identical unique fitting flights and identical hyperparameters**. A SHA256 of the original schedule ordinal and fixed salt assigns exactly one of original, FAA unavailable, TAF unavailable, both unavailable, approximately 25% each. The mask is selected without labels, preserves schedules and labels, and is identical across horizons for shared ordinals. No row duplication or test-dependent parameter selection. Evaluate all four source states, same 4,266 schedules and 428 daily review slots. Report Brier, log loss, AUC, AP and known events caught, false reviews and unknown reviews from original metrics. Report full-source degradation as well as outage improvements. Validation isotonic is separately recorded, not used to change raw comparisons.

This is a **post-hoc retrospective research experiment**, not actual outage probability estimation, a pristine test, or genuine predeparture receiver evidence. No candidate is promoted. Four new fits are separate from the preserved original 64 candidates. The exact source workflow must complete before reporting results.

## Code

- [Original weekly challenger sweep](../scripts/pilot_weekly_challenger_sweep.py)
- [Source-free regression](../scripts/test_pilot_weekly_challenger_sweep.py)
- [Original source workflow](../.github/workflows/pilot-weekly-aviation-source.yml)

No original collaborator weights, protected holdout, production database or customer data used.
