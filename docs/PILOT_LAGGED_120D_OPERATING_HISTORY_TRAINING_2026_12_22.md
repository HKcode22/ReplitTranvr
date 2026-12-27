# 120-day conservative historical-outcome features — genuine BTS training study

**Purpose:** Actually train LightGBM on the original 21-month BTS cohort and investigate whether *older, rolling airline/airport/route disruption history* adds signal to the existing 23-feature static plus frozen-reference model. This is an original new feature hypothesis, not a rerun of already-completed fixed recency weighting, calendar-only engineering or 2024-Q1-only rate lookup.

## What the code computes and why

For each target month from January 2025 through June 2026, only known binary labels of flights in the original **January–March 2024 frozen reference** or **2025 training** may be used as prior history. A source month must end **more than 120 days before the first day** of the scored month. Entire months are excluded at the boundary. January–March 2026 calibration labels and April–June 2026 comparison labels are **never** sources of model features.

For example, an April 2026 flight may use known outcomes through November 2025 but not December 2025; the cutoff is approximately December 2, 2025. A June 2025 flight may use January 2025 after the conservative gap, while May 2025 cannot. A source month is only a proxy for released history: BTS original monthly **actual publication/receiver time remains unverified**, so these are retrospective experimental predictors, not ready-to-serve T-minus sources.

Add **11 numeric columns** to existing nine static schedule + fourteen frozen Q1-2024 historical-rate columns: one lagged global prior; for each of carrier, origin airport, destination airport, route and carrier+route, a log count and shrunk event rate. The event rate is (old positive count + 100 × global earlier positive fraction) / (old known count + 100). Missing sparse groups fall back to the prior, never zero events. Each target has its own historical labels and model.

## Predetermined real four-fit comparison

| Target | Model 1 | Model 2 | Population |
|---|---|---|---|
| Cancellation | fixed LightGBM with existing 23 frozen features | SAME LightGBM config plus 11 lagged features | Known 2025 flight labels |
| Material60 (cancellation or >=60-minute departure delay) | same 23-feature control | same 34-feature challenger | Known 2025 flight labels |

Source-first capped original BTS: 285,714 2024-Q1 frozen reference schedules, 1,142,856 2025 training schedules, 285,714 2026-Q1 calibration schedules and 285,714 April–June 2026 already-exposed development schedules. Material60 has independently verified one unknown per later partition. Four models must actually fit; no results are invented before the Actions evidence.

Compare Q1 calibration and April–June raw versus intercept-corrected Brier, AUC, average precision, ECE, monthly metrics, exact fitting seconds, model SHA (temporary, not uploaded), feature gains and fixed daily 5/10/20% review catches including flights with missing labels. Paired calendar-day bootstrap is descriptive only.

## Scientific stop and next-source rule

April–June 2026 has already been inspected across other experiments. Report the result without treating it as independent scientific acceptance or selecting a release champion. Reject or archive if lagged history worsens same-cohort calibration/ranking/captures; if mixed, require a fresh independent future cohort **with genuine original-source issue/receive clocks**. A 120-day gap is a research hypothesis, **not proof** that BTS results were actually published by that time.

This new research does not use FAA, NOAA/IEM weather, actual assigned aircraft or partner customer data; those remain separate high-priority source-qualification directions and no additive lift from them is claimed here. Preserve Mahid/Almurtada/Claude original V1/V2/V3 weights and original integrations. No paid API, protected study or server deployment. customerReady=false.

**Actual code:** scripts/pilot_lagged_history_experiment.py  
**Adversarial chronology tests:** scripts/test_pilot_lagged_history_experiment.py  
**Actual-source GitHub training:** .github/workflows/pilot-lagged-history-training.yml

## First-run failure preserved

[Run #51270054173](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270054173) failed at synthetic preflight test with KeyError 2025-05. May was not in the intentionally sparse fixture. The assertion now checks February (present) and still proves January training labels cannot enter before the completed-month 120-day boundary. Three other tests passed. No data source was downloaded or model fitted on that failed run. The changed test file retriggers four real original BTS fits; no numerical lift claims before artifact verification.
