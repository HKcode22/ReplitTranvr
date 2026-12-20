# Why the Travnr historical models plateau — December 19, 2026 Pacific

## Evidence, not another claim of completed training

The 34-month original BTS catalog (Jan 2024–Oct 2026) contains **20,002,715 parsed flight records**, but **all 34 months were NEVER used together as training rows**. Doing so would leak outcomes from 2026 calibration/validation and protected future-date cohorts.

- [Verified 34-month original logistic run 50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358): 300,000 selected, **210,674 fitted January 2024–December 2025**, 52,778 January–June 2026 validation, and 36,548 July–October 2026 reserved historical cohort.
- [Verified 34-month one-million challenger run 50224640333](https://github.com/HKcode22/ReplitTranvr/actions/runs/50224640333): 1,000,000 selected, **704,018 fitted 2024–2025**, 83,307 January–March 2026 calibration, 90,629 April–June 2026 exposed development, and 122,046 July–October reserved. Historical CatBoost base on the same million-report research cohort reached Brier **.163130**, AUC **.705194** for the composite outcome, but a different direct material head was only **.078222 Brier / .681940 AUC**; results are not comparable across different targets.
- [Verified larger direct-priority run 50572726947](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572726947), code `15776940159adfbd49e8b3b8c7e70b18c58ec111`: **21 months / 2,000,000 equal-month capped rows**. 2024 Jan–Mar (**285,714**) are a frozen *historical rate reference*, **not CatBoost fitting rows**. Exactly **1,142,856 2025 schedules** are model fitting rows, **285,714 Jan–Mar 2026** calibration and **285,714 Apr–Jun 2026** exposed comparison. The study excludes 2024 May–Dec rather than demonstrating it cannot improve skill.

## The major demonstrated failure: calibration damages a genuinely better raw model

Same original 2m large-priority run; all comparisons on **identical April–June 2026 rows**, without April 2024 or July–October 2026 holdout outcomes:

| 2m study target, 2026 Apr–Jun | Constant Brier | Static raw Brier | History raw Brier | History Jan–Mar-calibrated Brier | Raw history AUC | Raw history AP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cancelled (285,714 / 3,292) | .01140010 | .01148641 | **.01139947** | **.01184747** | .73210 | .03280 |
| Cancelled or operated delay ≥60 (285,713 / 25,375) | .08094444 | .07919264 | **.07891737** | **.08143958** | .67958 | .16723 |

**Direct material conclusion:** the *raw* history model beats the train-only constant by **.00202707 Brier**. The historic-recalibrated risk **loses that entire advantage** and becomes worse than the constant by **.00049515**. Cancellation's raw improvement relative to constant is only **.00000063**, statistically trivial as an unadjusted point estimate. The 2026 Jan–Mar calibration material prevalence was 31,213/285,713 (**10.92%**) versus the April–June comparison material rate of 25,375/285,713 (**8.88%**). The positive fitted intercept of **+.32267** lifts probabilities into a lower-prevalence seasonal period, making Brier/ECE worse. The analogous cancellation shift was **+.62661** and worsened its Brier too. This is **temporal base-rate drift and a calibration policy mismatch**, not evidence that the original raw material classifier cannot learn anything. These are descriptive results on repeatedly exposed development.

At fixed **10% daily reviewer capacity**, on the same 285,713 material flights, the frozen-history ranker identified **5,096 / 25,375** material events (20.08% recall), with **23,432 false reviews**. The baseline captures materially fewer. That is **research ranking skill but inadequate customer review precision**, not an alert-ready service.

## Additional root causes verified by experiments

1. **Limited prediction-time information.** BTS's final published schedule lacks issued-at/received-at T−6 clocks, independently verified inbound aircraft, rolling constraints and actual future weather. The new 6/6 NOAA synthetic TAF decoder proves a narrow public-source parser; it does not add qualified airline-specific features to BTS training.
2. **Rare and drifting outcomes.** Cancellation on these 2026 months is only 1.152%, so ROC AUC .732 does not imply strong cancellation precision (AP .0328). Both cancellation and material base rates change substantially by season.
3. **Training scope and sample design.** The 34-month million-row study fitted 704k 2024–2025 rows; the more recent 2m study fits only 2025 1.14m rows with 2024 Q1 as a historical reference. Equal monthly caps differ from population weighting; complete 34-month refit would contaminate validation/holdout.
4. **More columns are not automatically better.** The authentic [rich-schedule CatBoost comparison](BTS_2024_2026_RICH_FEATURES.md) reported base Brier .163130 versus rich .163220, and rich LightGBM worsened. In the 2024 cleaned feature ablation, all six added hashed-interaction heads got worse Brier and ECE; collisions rose from 26.18% to 75.77%.
5. **Calibration cannot repair weak ranking.** A monotone intercept adjustment leaves AUC/AP and the sorted reviewer queue unchanged. An improvement in Brier is not evidence that more disrupted services were detected.
6. **Model/evaluation cohorts are not directly interchangeable.** Large 2026 model/target numbers, historical 2024 four-month tests, seasonal 2023 experiments and one-million composite results have different populations, train windows and label definitions. Do not declare model progress from unmatched figures.
7. **Independent future validation is missing.** April 2024 remains protected in the smaller study; 2026 July–October was previously inspected elsewhere and is not a pristine project-wide acceptance test. No prediction-time live airline source/right, actual partner comparator receipts or verified advisor interventions.

## Engineering decision — before Tuesday December 22

1. **Do not deploy the harmful 2026 Jan–Mar intercept adjustment as the customer probability.** Retain frozen raw and calibrated alternatives side by side in research evidence; never auto-promote one chosen by looking at April–June.
2. **Run one bounded, matched larger-season CatBoost comparison** using the existing Q1 2024 historical reference, **adding September–December 2024 to the 2025 fitting population** while retaining the identical original per-month samples/labels for 2025 and all Jan–June 2026 calibration/evaluation. Exclude protected April 2024, July–October 2026, final-tail and all postflight features. Explicitly compare old frozen CBM bytes, raw and calibrated Brier/AUC/AP, date-clustered uncertainty and fixed review budget, on unchanged identities. This tests whether additional *earlier seasons* add useful signal without contaminating future dates.
3. **Improve the calibration protocol separately**: fit an offset/slope using strictly earlier calibration, audit on a later development slice and only freeze for a genuinely unexposed future period. Do not decide a production threshold or suppress adverse outcomes on repeatedly exposed development.
4. **Customer-readiness acceptance remains blocked** by independently timestamped licensed as-of observations, airline/operating identity, prospectively measured error, authorized TravelPlex shadow workflow and controlled browser deployment. December 22 is an engineering/prototype target, **not permission to call a research classifier production-ready**.

**No original model, protected test or production environment was changed by this diagnosis.** A green training workflow proves the code executed; it cannot by itself certify predictive quality.


## Follow-up early-month calibration engineering — method-selection protocol
A separate source-backed workflow will **reload the four verified original two-million-cohort CatBoost model files**, fit candidate correction parameters only on 2026 January–February labels, choose the raw/intercept/slope method by March Brier with a fixed minimum improvement of **0.00005**, and then report the chosen method on the already-exposed April–June cohort. This is a preallocated chronological *research diagnostic*, not an unexposed evaluation or proof the chosen March method generalizes. Existing [slope recalibration CI 50576605401](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576605401) had already shown the full-Jan–March slope partly repaired the harmful original intercept but did **not** beat the uncalibrated original large-model raw Brier for cancellation or material risk. This extension tests whether choosing a correction before April–June avoids the observed calibration regression. Source artifact and original CBM SHAs remain protected; no new fit of CatBoost trees, model promotion or customer scoring.
