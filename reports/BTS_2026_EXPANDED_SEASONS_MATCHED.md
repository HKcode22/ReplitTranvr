# First completed 25-month expanded-season comparison — research only

**Source-backed run:** [50587772661](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587772661), `pilot` commit `97f38b0a17a5b1a761baa3a4110d075f59f5a374`, completed successfully December 20, 2026. **Artifact:** [17351689614](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587772661/artifacts/17351689614), ZIP SHA-256 `bed2d1d560119a559eccf001ded055e3c99f031cb09ea714576ae24d6e05a2f6`; extracted `report.json` SHA-256 `9a21c91b8f6de11693faee33fb064399d9321a739bc325c8fbeb5deb995ece74`. The ZIP hash matches GitHub's reported artifact digest. All six expanded CatBoost `.cbm` bytes were streamed from the archive and independently SHA-256 checked against the report. The original frozen model hashes and same-source performance were checked by the successful workflow.

## Exact historical scope

Official BTS 25-month source: January–March and September–December 2024, all twelve 2025 months, and January–June 2026. Training has **1,523,808** schedules after four added September–December 2024 months; the original 2025-only training population was **1,142,856**. The unchanged 2024 Q1 historical reference, Jan–Mar 2026 calibration and Apr–Jun 2026 comparison each have 285,714 sampled schedules before target-specific label exclusions. April 2024 protected labels and July–October 2026 time-holdout rows were excluded. The Apr–Jun comparison has already been exposed during earlier project development and is **not** an independent final test. BTS final schedules are not issued-at T-minus flight snapshots.

The original frozen-history CBMs and each new arm score the **same Apr–Jun flight identities**. CatBoost parameters remain 300 iterations, depth 6, learning rate .06, L2 8, two threads and fixed seed. Added arms use label-blind train-only schedule-bank counts and then network features. This run predates the later holiday and frozen early-calibration extensions, whose newer source-backed workflows are still pending.

## Measured outcomes on the exposed comparison cohort

The constant reference below uses **each expanded head's observed 2024–25 training prevalence** applied to the same Apr–Jun observed labels. It is a common diagnostic for the four arms, not the original 2025-only model's own-fit constant. Negative Δ Brier is better than this constant.

| Head and arm | Known rows / events | Raw Brier | Δ vs common constant | AUC | AP | 10% reviews: captured / false reviews | 10% recall |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation constant (train 19,673 / 1,523,808) | 285,714 / 3,292 | .011391 | — | — | — | — | — |
| Cancellation original | same | .011399 | +.000008 | .7321 | .0328 | 994 / 27,534 | 30.19% |
| Cancellation expanded static/history | same | .011403 | +.000011 | .7284 | .0326 | 980 / 27,548 | 29.77% |
| Cancellation plus schedule bank | same | .011479 | +.000087 | .7216 | .0289 | 1,025 / 27,503 | 31.14% |
| Cancellation plus network | same | .011500 | +.000108 | .7277 | .0297 | 1,035 / 27,493 | 31.44% |
| Material-60 constant (train 128,630 / 1,523,807) | 285,713 / 25,375 | .080945 | — | — | — | — | — |
| Material-60 original | same | .078917 | −.002027 | .6796 | .1672 | 5,096 / 23,432 | 20.08% |
| Material-60 expanded static/history | same | .078827 | −.002117 | .6804 | .1682 | 5,134 / 23,394 | 20.23% |
| Material-60 plus schedule bank | same | .078577 | −.002367 | .6838 | .1675 | 5,245 / 23,283 | 20.67% |
| Material-60 plus network | same | **.078495** | **−.002450** | **.6843** | **.1692** | **5,312 / 23,216** | **20.93%** |

The material network arm captures **216 more events** than the original at exactly 28,528 daily allocated reviews, but still misses **20,063** known material events. Its precision is **18.62%**. The hypothesized 30% recall and 25% precision at 10% reviews are unmet. Cancellation Brier worsens with every expanded arm even though the network arm captures 41 more cancellations at this one workload. These are different metrics; no arm is declared a champion.

For raw static/history expansion versus original, the 91-service-date descriptive paired Brier difference interval is **[−.000180, −.000011]** for material and **[−.000013, +.000018]** for cancellation. The incremental bank-versus-expanded and network-versus-bank intervals both cross zero for both heads. This is exploratory, repeated-development uncertainty, not prospective validation. Jan–Mar intercept calibration worsened Apr–Jun Brier relative to each corresponding raw arm; material network raw .078495 versus calibrated .080632 and cancellation network raw .011500 versus calibrated .012061. Calibration choice is not justified by these already seen labels.

## Decision and next check

This completed source-backed run demonstrates a **small retrospective material-model gain** and a weak reviewer-capture gain under a fixed budget, alongside cancellation deterioration. It does not qualify a customer risk percentage, live notice, waiver, itinerary decision or model promotion. Wait for the more complete 25-month holiday/early-calibration source run, compare it on the same cohort and report any failure honestly. A genuinely fresh later cohort, authenticated preissue source clocks, operating-flight identity, licensed/current partner data and measured advisor outcomes are still required for a customer trial.
