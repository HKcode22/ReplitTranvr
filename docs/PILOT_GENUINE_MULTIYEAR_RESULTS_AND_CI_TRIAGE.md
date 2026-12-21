# Genuine multi-season BTS modeling results — what the long GitHub runs actually did

**Observed December 21, 2026. Pilot `5B`, research-only. All numbers below inspected directly from the downloaded real GitHub Actions artifacts, not guesses from the script.**

## A. Which job ran for 1 hour 8 minutes?

The [34-month BTS, two-target CPU training run #50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757), source commit `bec15be21b85fa4e611678ba7d80aad73ee387a0`, succeeded in **4,108 seconds (~68.5 minutes)**. [Download its exact artifact #17434651430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430): actual `model.json` weights, `report.json` and readable `report.md`.

**That was genuine public BTS original acquisition, feature cleaning/sampling, training and validation.** It did not train for an hour: the report recorded **1,434 seconds (~23.9 minutes)** to read/normalize/sample/deduplicate the downloaded monthly CSVs and **6.35 seconds to fit the cancellation model** plus **6.39 seconds for material60**. The remaining wall-clock time includes 34 original monthly downloads, environment/CI/verification, and metrics across 139,710 held validation rows. All models were CPU. Downloading and preparing data dominates the workflow duration.

Original BTS Jan 2024–Oct 2026: **34 monthly sources; 20,002,715 physical source rows inspected**. The source-independent seeded reservoir retained **800,000 distinct scheduled flights**, not 20 million training examples. Per-head train **563,258**, separate Jan–Jun 2026 validation **139,710**, Jul–Oct 2026 schedule-only reserved **97,032**. That last period's original cancellation/delay columns were stripped *before normalizing flight rows*. Outcomes were never used for train/test selection.

### Actual independent heads and real source population

| Actual historical measure | Cancellation | Cancellation OR departure≥60 minutes |
|---|---:|---:|
| 2024–2025 train rows | 563,258 | 563,257 |
| Train positives | 8,064 | 50,579 |
| Jan–Jun 2026 validation | 139,710 | 139,710 |
| Validation positives | 3,038 | 13,813 |
| **Validation ROC AUC** | **0.68492** | **0.63136** |
| Validation average precision | 0.04789 | 0.15117 |
| Validation Brier | 0.021137 | 0.088460 |
| Constant train-prevalence Brier | 0.021327 | 0.089176 |
| Actual `model.fit` time | 6.35 seconds | 6.39 seconds |
| Hypothetical top 10% of daily flights reviewed | 14,053 | 14,053 |
| Known events captured in those reviews | 655 (of 3,038) | 2,402 (of 13,813) |
| Known false reviews | 13,398 | 11,651 |
| Expected captured by uniform random review | 305.8 | 1,389.7 |

**Result:** There is measurable ranking signal against random selection in the larger sample, but false review burden remains high. The model uses **nine original static scheduled-flight feature families**, hashed into **8,192 positions**, NOT all saved team's 163 features. The result is **retrospective research on final BTS monthly scheduled records**, not proof of source-received T−2h forecast or a partner production model. July–Oct protected outcomes remain sealed, not a fresh independent grade.

The earlier [34-month #50781590941](https://github.com/HKcode22/ReplitTranvr/actions/runs/50781590941) also passed with the same split and metrics but predated the stronger pre-normalization label suppression. Do **not** conflate those source masks.

## B. What completed in the ~36-minute 21-month study?

The [actual 21-month CatBoost and LightGBM experiment #50779982662](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662) passed on exact commit `de7f47343d39a05c8787b2bbd88dd60449993bba`. [Artifact #17431086393](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662/artifacts/17431086393) contains original measured CatBoost `.cbm` weights, source report and independent LGBM comparison `report-lgbm-alternatives.json`. The compressed bundle is ~164 MB. The code sampled **95,238 per month** of 21 BTS months: 285,714 older 2024 Jan–Mar frozen history rows, **1,142,856 2025 training rows**, 285,714 Jan–Mar 2026 calibration and 285,714 Apr–Jun 2026 already-exposed retrospective comparison. Cancellation/mat60 unknown/eligible denominators are checked independently.

This longer source cohort **still uses only 9 static features for the baseline** versus **23 columns when 14 train-earlier historical carrier/route rate features are added**. The archived original team 163 feature column schema is not fitted in this experiment.

| Outcome, measured April–June development period | Candidate | ROC AUC | Average precision | Brier (Jan–Mar intercept-calibrated) |
|---|---|---:|---:|---:|
| Cancellation (3,292 / 285,714 events) | CatBoost static | 0.71046 | 0.02985 | 0.012163 |
| Cancellation | CatBoost + frozen old history | 0.73210 | 0.03280 | 0.011847 |
| Cancellation | LightGBM regularized static | 0.73720 | 0.04084 | 0.011440 |
| Cancellation | LightGBM regularized + history | **0.73999** | 0.04077 | 0.011453 |
| Cancellation | LightGBM class-balanced static | 0.72985 | **0.04111** | **0.011388** |
| Cancellation | LightGBM class-balanced + history | 0.73280 | 0.04089 | 0.011408 |
| Material60 (25,375 / 285,713 events) | CatBoost static | 0.67709 | 0.16604 | 0.082261 |
| Material60 | CatBoost + frozen old history | 0.67958 | 0.16723 | 0.081440 |
| Material60 | LightGBM regularized static | 0.68321 | 0.16954 | 0.079519 |
| Material60 | LightGBM regularized + history | **0.68399** | 0.17043 | 0.079509 |
| Material60 | LightGBM class-balanced static | 0.68242 | 0.17032 | 0.079272 |
| Material60 | LightGBM class-balanced + history | 0.68363 | **0.17206** | **0.079245** |

Some variants outperform the earlier matched CatBoost baseline on observed Brier and/or ROC AUC. Adding 14 earlier historical columns to LightGBM improves AUC slightly but can worsen Brier. This is **not a universal improvement**, and results use an **already inspected April–June development period**. Treat differences as research, not as valid model winner selection, confidence claims or product approval.

**Important caution:** Class-balanced LightGBM's **uncalibrated** Brier was enormous (cancellation ~0.14, material60 ~0.225), with intercept calibration reducing it to values above. A class-balancing trick does not automatically produce useful probabilities; calibration choices matter.

## C. What is *not* proven by having 20M BTS plus many claimed aviation-source rows?

Each flight is one independent scheduled service; four different T-minus source queries on it are not four new independent flights. The **163 saved combined-model feature names** are inputs across 18 original saved heads; they are neither 163 jointly receiver-qualified live fields nor 163 independent BTS source records. Our **26 archived FAA/IEM source fields** were joined to just **14,764 flights from three airports for one April 7-day test**, not independently shown on all 20M BTS rows.

The repo also has genuine archived IEM METAR weather research on selected ten months / three airports and original team's FAA/NWS/aircraft features. A million weather observations cannot simply be multiplied by every BTS flight to create honest matched training rows: correct airport, issued/observed-before-cutoff, validity, identity, receiver receipt and missingness matter. No one should claim full 20M×163 source completeness until a signed, measured per-flight coverage matrix exists.

## D. CI failure triage and current state

- **Passed exact-head**, [34m #50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) ~68min, train/evaluate both distinct heads, no protected outcomes.
- **Passed exact-head**, [21m #50779982662](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662) ~36min; 8 LightGBM and 4 CatBoost same-cohort model fits; artifacts available.
- **Passed**, [offline #50782161540](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161540), exact head before this document.
- **Passed**, [registered historical synthetic advisor demo #50775331026](https://github.com/HKcode22/ReplitTranvr/actions/runs/50775331026).
- **Earlier failed intermediate heads** [50779565314](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779565314) (float32 exact-equality test), [50782081312](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782081312) (malformed synthetic CSV newline), [50782081274](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782081274) (same intermediate test), and [50782081106](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782081106) (cancelled before full model proof): not independent negative assessments of latest successful models, but real engineering/CI failures recorded, not hidden.

## E. What to work on next

1. Improve **predictive features** on matched realistic multi-season cohorts before adding costly algorithms. Start with explicitly outcome-blind holiday/calendrical seasonality, historical aircraft/FAA/METAR validity and failure-at-cutoff tests; test useful interactions and disclose as-of limitations.
2. Add fixed before-fit feature-audit with original SHA, chronological membership, missingness, suspiciously target-derived inputs and training-only category dictionaries. Never infer from saved model column counts that source coverage exists.
3. Compare each new feature group on exactly the *same* 1.14M training / 285k development samples and per-target metrics, with one candidate selected on calibration only; avoid using exposed comparison outcomes for repeated winner declarations.
4. Expand trusted airport weather coverage only when original sources are actually retrieved and source-matched. Existing IEM archive is a real public-source integration; additional third-party paid providers are not automatically needed.
5. Wednesday December 23, 2026 is a sensible **engineering evidence checkpoint**, not a fabricated claim that real TravelPlex partner rights, 2h original source receipt, prospective result or commercial model have appeared.
