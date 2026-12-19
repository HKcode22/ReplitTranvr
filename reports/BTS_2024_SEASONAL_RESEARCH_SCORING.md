# Genuine six-model 2023-season CatBoost research-only scoring on a fictional 2024 March flight

**Backend implementation and real model CI:** [50486512593 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512593) at exact code SHA `6f4b2f02a6a790119ce25c5d9a4ff727f3d60469`. [Companion offline regression and checkpoint gate 50486512561 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512561). [Download the six authentic model readback and scores JSON](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512593/artifacts/17309121961).

## Why this exists

Previously six genuinely trained `2023-02/05/08/11 + 2024-01` CatBoost files existed only in temporary archived source CI [50482298739](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739), and a separate analysis [50485955787](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787) tested all six against historical source. The new minimal **backend research scorer** [`scripts/score_seasonal_research.py`](../scripts/score_seasonal_research.py) turns those exact six fitted binary files into an inspectable, **SHA-verified, February-intercept-calibrated research inference result** for a *strictly fictional March 2024 flight schedule*. This is intentionally not deployed in the registered historical demo, production or a live prediction API.

The real GitHub job downloads the original six fitted .cbm files (maximum 40 MiB/file), validates their exact SHA256 and positional nine-category schedule features, restricts input to seven anonymous strictly bounded schedule attributes, rejects post-outcome columns, false research-release flags, an April protected test date or a modern flight date, applies each fitted February 2024 calibration intercept, and derives monotone operated-severity risks + deterministic composed material risk **without fitting anything**. The original result intentionally says `customerReady:false`, `liveFlightForecast:false`, `familySpecificSupportVerified:false`, `independentAsOfTMinusQualified:false`, and `automaticPromotionAllowed:false`. All six model artifacts and the protected April seal remain intact.

## Actual authentic fitted model output — fictional research schedule

The test schedule uses `2024-03-12`, reporting carrier `AA`, origin `STL`, destination `BOS`, scheduled 06:15 local, distance 1031 miles, a deliberately fictional service number, and no true airline-issued snapshot or traveler record.

| Six fitted retrospective research head | Returned score |
| --- | ---: |
| Historical cancellation head | .014698 |
| Conditional operated departure delay ≥15 min | .081277 |
| Conditional operated departure delay ≥30 min | .077967 |
| Conditional operated departure delay ≥60 min | .052232 |
| Conditional operated departure delay ≥120 min | .026883 |
| Direct cancellation OR operated≥60 material head | .068191 |
| Non-fitted composed material from cancel and conditional operated≥60 | .066163 |

These are *research-score software outputs*, **not** calibrated operational probabilities for this fictional or any real current flight. The previously measured real May/June empirical performance remains [in the genuine source audit](BTS_2024_SEASONAL_PROBABILITY_COHERENCE.md): on an exposed historical 120k cohort the composed Brier .096462 barely improves on Jan-only constant .096651, but log loss and calibration remain worse than constant; at 10% human reviewer capacity 79.44% of direct material events are missed. A single fictional schedule's scores provide **no new predictive accuracy evidence**.

## CI and deployment separation

- [Six genuinely fitted 2023-season+Jan2024 models 50482298739](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739) — actual official BTS data cleaning and model-fitting.
- [Source-matched same MayJune six-head benchmark 50483712377](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377) — real pre-existing model error study.
- [Real six-head probability composition 50485955787](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787) — actual 120k source Brier/AUC/AP/ECE/nesting and no customer promotion.
- [New actual model SHA/research scorer execution 50486512593](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512593) — **PASSED**, all six fitted CBMs reloaded and scored on fictional 2024 March input, with raw and coherent output.
- [Exact fast offline tests 50486512561](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512561) — **PASSED**. They tested invalid report/hashes, April/current dates, PNR, forbidden outcome features and checkpoint enforcement. These tests are **not** a source-data training run.

**Future customer acceptance remains blocked:** true independently issued/received T−24/T−6/T−90 original source clocks, actual source rights and traveler permission, independent future model scores/outcomes, calibrated thresholds by cost, airline waiver/ticket policy and real advisor actions. No public serving of these unqualified newer weights, paid AeroDataBox acquisition, production database write or modification of `main`/UV022 occurred.
