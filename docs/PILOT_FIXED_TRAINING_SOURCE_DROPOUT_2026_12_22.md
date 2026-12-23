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

## Actual completed model training and independently downloaded aggregate — December 22 (Pacific)

**Source engineering SHA** `8ffbb36eddfb9d0cf28de5a2d0e2236902ad9cfa`. [Source CI #51077165484](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165484), job 157712502262 SUCCESS; [offline CI #51077165670](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165670), job 157712503395 SUCCESS, 504 Node tests, zero failures, original team and checkpoint audits. [Source artifact #17555008273](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165484/artifacts/17555008273) independently downloaded and archive SHA256 verified: `dbd3671a5f50408d1f6e84ed48700b0adb2052348929f065cdf09bd2270bc2b0`. Original aggregate JSON SHA256 `50bf8ae63d146d9429528f99c92df5b2a9c1f14ee7cec7425be9ce086753b7f6`.

All 68 fits (64 original and four additional) actually completed. Each additional fit used exactly 8,325 unique training flights: 2,064 unmasked, 2,072 FAA absent, 2,090 TAF absent, 2,099 both absent; no duplicate rows. Each validated on 2,173 and evaluated on 4,266 exposed flights (52 cancellation / 256 material60 events). The original 64 fits summed to 12.5346 seconds; additional four summed to 0.1662 seconds (model.fit only, not source retrieval or total CI). Four horizons are repeated copies, not independent flights. Cancellation training prevalence 601/8,325 = 7.2192%, exposed evaluation 52/4,266 = 1.2189%; material training 1,519/8,325 = 18.2462%, exposed evaluation 256/4,266 = 6.0009%. Large shift in this brief week.

| Horizon | Target | Source state | Brier original → dropout | AUC original → dropout | AP original → dropout | Known hits original → dropout (428 slots) | False reviews original → dropout |
|---|---|---|---:|---:|---:|---:|---:|
| T−2 | Cancel | Original | .012094 → .012223 | .30612 → .23971 | .00955 → .00902 | 2 → 1 | 426 → 427 |
| T−2 | Cancel | FAA absent | .012094 → .012223 | .30612 → .23971 | .00955 → .00902 | 2 → 1 | 426 → 427 |
| T−2 | Cancel | TAF absent | .012178 → .012267 | .30485 → .23876 | .00929 → .00899 | 0 → 1 | 428 → 427 |
| T−2 | Cancel | Both absent | .012178 → .012267 | .30485 → .23876 | .00929 → .00899 | 0 → 1 | 428 → 427 |
| T−2 | Material60 | Original | .058408 → .060071 | .49135 → .48449 | .05840 → .05623 | 24 → 17 | 404 → 411 |
| T−2 | Material60 | FAA absent | .058408 → .060071 | .49135 → .48449 | .05840 → .05623 | 24 → 17 | 404 → 411 |
| T−2 | Material60 | TAF absent | .059588 → .060270 | .49190 → .48223 | .05811 → .05584 | 19 → 17 | 409 → 411 |
| T−2 | Material60 | Both absent | .059588 → .060270 | .49190 → .48223 | .05811 → .05584 | 19 → 17 | 409 → 411 |
| T−6 | Cancel | Original | .012109 → .012198 | .28694 → .22732 | .01070 → .00891 | 0 → 1 | 428 → 427 |
| T−6 | Cancel | FAA absent | .012109 → .012210 | .28694 → .22812 | .01070 → .00892 | 0 → 1 | 428 → 427 |
| T−6 | Cancel | TAF absent | .012417 → .012227 | .26476 → .22442 | .01021 → .00886 | 0 → 0 | 428 → 428 |
| T−6 | Cancel | Both absent | .012417 → .012238 | .26476 → .22607 | .01021 → .00889 | 0 → 1 | 428 → 427 |
| T−6 | Material60 | Original | .061106 → .060296 | .48092 → .48663 | .05637 → .05686 | 21 → 18 | 407 → 410 |
| T−6 | Material60 | FAA absent | .061106 → .060296 | .48092 → .48663 | .05637 → .05686 | 21 → 18 | 407 → 410 |
| T−6 | Material60 | TAF absent | .065697 → .060296 | .47676 → .48663 | .05553 → .05686 | 18 → 18 | 410 → 410 |
| T−6 | Material60 | Both absent | .065697 → .060296 | .47676 → .48663 | .05553 → .05686 | 18 → 18 | 410 → 410 |

**Decision: do not promote.** Brier improved 6/16, worsened 10/16. Known captures improved 5/16, worsened 8/16, tied 3/16. All four April 5 raw validation Briers worsened; all 16 dropout AUCs below 0.5. At primary T−2 material with original sources the model caught 17/256 instead of 24/256, seven extra missed events at identical review capacity. T−2 cancellation caught 1/52 instead of 2/52. Six-hour material both missing had a lower Brier but unchanged 18/256 captures. A constant fitted training prevalence gives Brier 0.01564116 cancellation / 0.07140301 material, but beating this shifting-rate baseline does not demonstrate ranking skill. All dropout AUCs below chance and AP below exposed prevalence. ECE not recoverable from original aggregates; no fabricated calibration claim. No independent true T-minus schedule or source receipts. Do not tune again on Apr6–7; next scientific priority more temporally varied training/source coverage and an untouched later evaluation, not another favorable post-hoc choice on this week.

New independent aggregate audit: [script](../scripts/pilot_source_dropout_audit.py) and [workflow](../.github/workflows/pilot-source-dropout-audit.yml). It verifies source SHA, paired fit identities, original event/row and review denominators, recovers train-prevalence comparator and missed events, checks all 16 original comparisons and rejects six tampering cases. No refit or new private source acquisition. Audit CI pending at authoring.

## Independent audit CI verified

The preceding dropout result is now independently verified: [audit #51241470706](https://github.com/HKcode22/ReplitTranvr/actions/runs/51241470706) SUCCESS job 158278705929, all 16 original pairs and six tamper regressions passed, aggregate artifact #17624511259. [Offline #51241469547](https://github.com/HKcode22/ReplitTranvr/actions/runs/51241469547) SUCCESS for exact parent 6668d2027ecb607acd2516751d66d8055c65a354. Do not promote the four dropout candidates.
