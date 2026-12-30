# E04 — Verified original-BTS airport-mix Brier sensitivity

**Research date:** December 29, 2026 Pacific / December 30 UTC.  
**Source branch:** `pilot`. **New code commit:** `5e66e759150636459a7354f132ca372b5dab2867`.  
**Exact source-free research CI:** [52665050274](https://github.com/HKcode22/ReplitTranvr/actions/runs/52665050274), **SUCCESS**.  
**Uploaded artifact:** `pilot-e04-original-hub-mix-brier-sensitivity`, GitHub Actions artifact **18203809355** (created December 30 2026 02:43 UTC).  
**Source-preserving method:** [prespecified protocol](PILOT_E04_ORIGIN_MIX_BRIER_PROTOCOL_2026_12_29.md).

## What genuinely ran

The new Python source-free workflow ran adversarial tests, re-verified previously pinned E04 rich-source 15-month artifact **18148758218** against ZIP SHA-256 `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`, all eight saved original native LightGBM weights and receipts, BTS/FAA/IEM source and originally reported subgroup metrics, and the independent BTS original six-origin source census **18154180525** tracked by `reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json`. The model-score subgroup reconstruction, source/role boundaries and output no-promotion assertions passed. The CI itself uploaded its bounded aggregate JSON (not per-flight source or protected data).

The empirical retrospective diagnostic uses the already-exposed **February–March 2026** E04 model development sample of **51,878** selected six-origin scheduled flights; the independent original BTS six-hub source **244,425** complete eligible schedule identities over those months. Original sampled outcomes: **1,124 cancellations** and **5,584 Material60** positives. No new model training, calibration fitting, source acquisition, provider call or customer interaction occurred.

## Verified descriptive results

The airport-only six-hub original-source mix differs from the original evaluation sample by total variation **0.0045390909**, or **0.4539%**. The nominal airport-weighted Kish sample ESS is **51,871.33** of 51,878 schedules. This is a composition weight diagnostic, **not** a cluster-adjusted statistical effective sample size or proof of exchangeability.


| Target and candidate | Original sample calibrated Brier ↓ | Reweighted original BTS airport-mix Brier proxy ↓ | Mix-only change |
|---|---:|---:|---:|
| Cancellation STATIC | 0.021212186 | 0.021240934 | +0.000028748 |
| Cancellation METAR | 0.020352416 | 0.020378162 | +0.000025746 |
| Cancellation FAA | 0.019813309 | 0.019832687 | +0.000019378 |
| **Cancellation JOINT** | **0.019633026** | **0.019653452** | +0.000020425 |
| Material60 STATIC | 0.094316597 | 0.094441279 | +0.000124682 |
| Material60 METAR | 0.086909717 | 0.087013103 | +0.000103386 |
| Material60 FAA | 0.084741896 | 0.084824573 | +0.000082677 |
| **Material60 JOINT** | **0.082948194** | **0.083034017** | +0.000085823 |

**JOINT remains the lowest-Brier candidate in this narrow origin-mix sensitivity**, ahead of FAA by **0.000179236 cancellation** and **0.001790557 Material60** under the reweighted original-BTS-origin-share proxy. The ranking STATIC, METAR, FAA, JOINT remains the same as the original sampled descriptive development Brier. That is not a statistical winner selected with an independent validation set. The values are descriptive retrospective conditional subgroup-loss projections using the already exposed sample.

### Valid conclusion and unresolved source risks

The observed difference in **airport-origin aggregate mix** is too small to materially alter these previously computed E04 model scores. This does **not** establish that 392,054 retained flights represent all 1,892,037 eligible original BTS six-origin identities within each airport/month/carrier/FAA-availability stratum, much less future airline-issued live schedules or TravelPlex bookings. A correct airport mixture does not validate a risk model or correct source/case selection, publication-time leakage, target ascertainment, cabin/ticket population, airport operation quality, historical receiver clocks or rights.

This study **cannot** prove true generalization to the original full BTS source flight population because *within-airport sampled conditional losses are only assumed in the weighting formula, not independently validated*. It also does not assess T24/T6/T2 as-of source clocks or provide a fresh independent blind validation.

### Decision and model ledger

- **Scoped E04 quantitative source-composition sensitivity audit: completed with authenticated original SHA/weight source readback and genuine native CI.**
- **New model fits: zero.** Previously verified E04 eight native fits were only read, not rerun. No new trained weights produced.
- **Model selection: none.** Incumbent V3.1 and prior E04 candidate weights are unchanged.
- **Scientific remaining work:** validate original schedule/FAA/METAR issue and receipt clocks, independently test within-origin source/sample/covariate shift, acquire lawful forward-looking partner evidence, and collect independently matured prospective results if/when authorized. The separate E04/E05 *six source-availability mask* four-native-fit candidate is ongoing under [workflow 52661821987](https://github.com/HKcode22/ReplitTranvr/actions/runs/52661821987); its actual fit count must be determined from that separate source-backed report, not inferred here.
- **Customer delivery:** L0 truthful synthetic historical preview previously verified. Authorized opt-in L1 human feasibility shadow remains permission/rights/source-clock/privacy dependent, and separate L2 predictive efficacy is unproven. No real partner GO.
- **HOLD flags:** `promotionAllowed=false`, `customerReady=false`, `independentBlindValidation=false`, `originalReceiverReceiptVerified=false`, `originalAsIssuedScheduleVerified=false`, `withinOriginSelectionExchangeabilityProven=false`, `developmentUsedForModelSelection=false`, `newModelFits=0`.
