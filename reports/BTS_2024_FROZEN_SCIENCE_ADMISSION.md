# Travnr Pilot — Frozen-model scientific admission and error/drift diagnosis

**Date:** December 19, 2026. **Status:** Valid research evidence, **CUSTOMER MODEL REFUSED**.

**Verified exact-head:** [Real artifact / six-CBM SHA-bound science CI **50480252042**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480252042) and [offline regression **50480252028**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480252028) on code commit `5f7e06fa7d807903385e0c3835c81caae2ae2081`. Reuses genuine source-backed original fitted CBM weights from [50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604) and actual frozen May/June original BTS later-date results from [50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224). No new source download, retraining, new provider or production deployment was performed.

[Download machine-readable verified admission artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480252042/artifacts). The signed-source provenance and actual external timing are **not** established by these GitHub artifact checks; SHA checks prove local bytes against this original run's manifest, not independent authenticity or valid T-minus availability.

## What the source-linked engineering gate checks

The gate actually reads all six archived `.cbm` files and verifies SHA-256 hashes against their exact original training report. It also verifies source-month SHA catalogs, source cleaning and label denominator audit, original January prevalence, February calibration offsets, original March error measurements, the unchanged later May/June metrics, all six head-specific candidate/reference denominators, independent monthly weighted Brier accounting, reliability-bin event counts, descriptive flight-date clustered confidence intervals and the fixed 5/10/20-percent daily advisor-review counts. April 2024 remains **SEALED**. Tampering or contradictory reported statistics must cause a nonzero engineering rejection; correct evidence produces a PASSed technical CI whose *scientific result is still NO GO*.

## Actual observed error/drift measurements

The static nine-field-only CatBoost models fit January 2024, calibrated their intercept February 2024, were evaluated in March development, then evaluated **unchanged** in May and June 2024. May/June were used in previous broader historical research, so this is a model-specific later-date transfer test, NOT a pristine project-wide holdout.

| Outcome head | March event share | May–Jun event share | Event-rate change | May–Jun Brier skill vs January constant | May–Jun predicted minus observed event rate |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cancellation | 0.85% | 1.35% | +0.51 pp | +2.48% | −0.63 pp |
| Operated ≥15 min | 20.62% | 25.21% | +4.59 pp | +0.57% | −9.81 pp |
| Operated ≥30 min | 13.37% | 17.18% | +3.80 pp | −0.74% | −7.63 pp |
| Operated ≥60 min | 7.02% | 9.61% | +2.58 pp | −1.30% | −4.88 pp |
| Operated ≥120 min | 2.62% | 3.96% | +1.34 pp | −0.62% | −2.03 pp |
| **Direct material (cancellation OR ≥60)** | **7.81%** | **10.83%** | **+3.02 pp** | **−2.64%** | **−5.41 pp** |

**Interpretation:** In the later two months, the model systematically *underpredicted* the prevalence of material disruption by about **5.4 percentage points** (aggregate fitted score minus actually observed rate). The event base rate itself increased from **7.81% in March** to **10.83% in May/June**. These are associated changes, NOT proof of a single causal reason such as weather or carrier policy. Later direct material ECE rose by **+0.0222** relative to March. This means the candidate's probability calibration is not stable enough to advertise actual current-flight risk.

The candidate's later-date material Brier **0.099199** is worse than the exact same May/June rows under January-only constant probability **0.096651**, with positive paired 61-service-date descriptive interval **[+0.001491,+0.003872]** for candidate-minus-constant. Four of six heads fail the simpler constant reference. At 10%-daily review capacity, **1,663 of 12,995** material events were identified, **11,332 missed**, and **10,364 reviews were false positives**. Observed capture versus *uniform random expectation* was about **1.19× at 5%**, **1.28× at 10%**, and **1.35× at 20%** capacity; this is not a comparison against FlightAware or an actual travel advisor.

## What this does and does not accept

- **ENGINEERING VERIFIED**: reproducible real model hashes, separate February offset, target-specific denominator, source-cleaning accounting, month/airline model errors, Brier/AUC/AP/log-loss/ECE and probability-calibration drift, date-block uncertainty, 5/10/20 review mathematics.
- **SCIENTIFIC MODEL NO GO**: direct material model still fails a simple training-prevalence baseline on the unmodified later-date evaluation. Model accuracy, risk calibration, customer alert utility and physical gate-out semantics remain unverified for a future prospectively issued flight.
- **EXTERNAL DEPENDENCIES OPEN**: customer-approved live schedules/itineraries/status, original source issue/receipt cutoff evidence at T−24/T−6/T−90, real operating flight identity and POST label, properly authorized waiver/ticket/corporate-policy validation, actual paired advisor workload/action outcomes, independently acceptable future outcome data and real browser deployment.
- **RELEASE BEHAVIOR**: Do not add a live alert endpoint, retrospectively calibrate on May/June and then call it an independent test, unseal April to search for a more flattering result, claim a proprietary weather/tail signal without issue-time evidence, or swap the already SHA-verified registered historical demo's weights.

The next engineering work should focus on data/source availability and **prospective original timestamp capture**, followed by a newly planned time-separated cohort and agency decision study. Doing more regression hyperparameter tuning on exposed March/May/June would reduce evidence quality, not complete the Sunday customer pilot.

### Reproduce the exact immutable artifact audit without downloading the BTS CSVs

`npm run science:gate -- <downloaded-original-training-artifact-root> <downloaded-transfer-artifact>/transfer/temporal-transfer-report.json`

Or inspect [the exact real source-backed CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480252042). The six model binary artifacts and reports are retained only for the GitHub Actions artifact window, not permanently stored in a production registry or PostgreSQL.
