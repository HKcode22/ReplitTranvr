# Twelve authentic CatBoost research models — source-bound evidence accepted; customer release refused

**Scientific date:** December 19, 2026. **Result:** engineering model artifact evidence **VERIFIED** on [real 12-model SHA-check GitHub CI **50484447159**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447159) at exact code SHA `6b0b84add22d2d5c79589151bed166f17d2f15d5`. [Download the machine-readable scientific acceptance/no-go result](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447159/artifacts/17308227754). **The evaluation does not qualify a live customer flight-risk system.**

## What was actually read and tested

The bounded offline CI downloaded genuine six originally fitted January-only CatBoost CBMs from [real BTS training 50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604), genuine **six new fitted 2023 four-season plus Jan 2024 CatBoost CBMs** from [real source training 50482298739](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739) and the **same 120,000 May/June 2024 scheduled flight labels and predictions** from [source-backed six-head temporal evaluation 50483712377](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377). All three original model and source catalogs, **12 exact CBM file SHA256 values**, per-model independently learned February intercept shifts, four original 2024 and four older 2023 source fingerprints, two later 2024 source fingerprints, each six-target known-label denominator, monthly loss/prevalence, calibration bin census, paired service-date intervals and fixed 5/10/20 same-day advisor review outcomes were cross-reconciled. It did **not** download new BTS flight CSVs, train additional trees, unseal April, use paid API, or change the already published research demo.

A correct research artifact yields **`SIX_HEAD_SOURCE_EVIDENCE_VERIFIED_CUSTOMER_RELEASE_REFUSED`** and a technical CI PASS. Any fraudulent changed model bytes, contradictory head statistics or a claim of customer approval must fail the test. Twelve CBM file SHA pins indicate integrity relative to original GitHub Actions reports only, **not independently authenticated source-provider issuance or production signing**.

## Actual model quality and business significance

Both six-head models are compared on exactly the same real official BTS May/June 2024 service records. Every expanded-season CBM has lower Brier than its corresponding January-only CBM. More older-season history genuinely improves the retrospective measured candidate relative to the original baseline.

| Target | Original Jan-only Brier | Four-season Brier | Jan train-only constant | Expanded ROC AUC | Expanded AP |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cancellation | .013573 | **.013421** | .013918 | .4956 | .0147 |
| Operated ≥15 min | .188010 | **.185084** | .189083 | .6761 | .3945 |
| Operated ≥30 min | .143681 | **.140760** | .142628 | .6605 | .2760 |
| Operated ≥60 min | .088114 | **.086551** | .086982 | .6407 | .1564 |
| Operated ≥120 min | .038297 | **.038171** | **.038061** | .5819 | .0530 |
| **Material: cancellation OR operated ≥60** | .099199 | **.098238** | **.096651** | .6000 | .1556 |

**Critical failure:** material disruption Brier **.098238 remains worse than the simple Jan-only constant .096651**. Direct material later-date ECE ~.053 and at predeclared **10% daily advisor capacity** the expanded seasonal model catches **2,220 of 12,995 actual material events**, a **17.08% recall**, with **10,775 missed cases** and **9,807 false-positive review flags**. AUC and AP represent retrospective ranking, not proof of an actionable correct risk percentage or earlier signal than a permissioned existing status service. The material 61-service-date descriptive 95% interval for expanded-minus-original Brier is **[-.001577, -.000462]**, but the May/June records were already examined elsewhere in the project, so this is not pristine independent test evidence.

The original April 2024 protected outcome set remains SEALED. Retrospective BTS schedule fields have **no independently qualified T−24/T−6/T−90 source issue time**, and no legal booking/waiver permission or real advisor outcome was assessed. **Production/customer model admission: NO GO.**

## Green versus failed CI evidence

- [Exact twelve-CBM source-artifact audit 50484447159 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447159): all 12 genuine model hashes and original matched-month results verified; delivers the explicit research valid/customer model refused verdict.
- [Exact-head 50484447130 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447130) and [GitHub CI-source-run links and SHA verifier 50484447145 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447145): regression and link integrity, not extra model training.
- [Initial offline test 50484372419 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484372419) and [initial science archive audit 50484372448 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484372448): first pure function expected production 120k source even for its synthetic 2k-row positive fixture, therefore refused the unit mock before real artifact readback. Fixed by separating the pure function's minimum bounded cohort (≥1k) from real GitHub source CI's **independent hard 120k population check**, and added a deliberate 999-row refusal regression. These earlier failures remain failures, not model results; the successful exact head follows a code repair.

## Recommendation and remaining owner-dependent steps

The historical **data-cleaning + four-season model training + source-matched six-head evaluation + reproducible model integrity + scientific no-go** workstream is completed for its bounded research scope. Customer operational release requires a representative **new genuinely independent future time block**, original permissioned source-issued/received T-minus snapshots at service time, actual operating departure target validation, advisor workload/false alerts compared to existing provider, airline waiver/ticket rights and permitted traveler consent. Training-only and testing scripts cannot create these external original records after the fact.

Find [full clickable ML CI/run/actual failures index](../governance/ML_CI_EVIDENCE.md), [main checkpoints](../governance/CHECKPOINTS.md), [seasonal fit report](BTS_2023_FOUR_SEASON_CATBOOST_MATCHED_MARCH.md), and [actual MayJune test report](BTS_2023_SEASONAL_MAY_JUNE_TRANSFER.md). The six + six authentic .cbm artifacts are in the two source run-specific temporary GitHub archives and are not a permanent production model registry.
