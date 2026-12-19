# REAL four-month BTS six-head development experiment — December 19, 2026

**Executed** [GitHub Action #50467857323](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467857323), successful, exact code at 7341f0d00bfa2c274291f0df91cec4e1da8e480b. Model artifact [17302130114](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467857323/artifacts/17302130114).

## Exact data and splits
- Four official BTS US monthly CSVs Jan–Apr 2024, 2,240,444 raw parsed source rows, deterministic capped 120,000 composite-eligible sampled rows (a subset, NOT all US flights).
- Fit Jan–Feb 2024: 57,082 rows. March development comparison: 31,917. April sealed: 31,001, no holdout outcomes evaluated.
- New source-backed portable six-head JS logistic model SHA256 fc5e396fdf99764acc041f9d0404cc4bf9e3e0ca93ffc6acfd9cae88f5b97c5b. Output manifest SHA256 f350ede1f511fd6752a7dc48461d4294b4ed7a2c230ecf25b3331ec75708da50.
- Real experiment only: no FlightAware pairing, valid T−6 receipts, operating-tail clocks, source rights for real client mail, or live model approval.

## March 2024 same-cohort results — candidate is worse than the constant Brier baseline in all six heads

| Outcome head | Model Brier ↓ | Train-only constant Brier ↓ | ROC AUC ↑ | AP ↑ |
|---|---:|---:|---:|---:|
| Cancellation | 0.014054 | **0.008590** | 0.4603 | 0.00739 |
| Operated >=15 minutes | 0.165630 | **0.163881** | 0.6446 | 0.29883 |
| Operated >=30 minutes | 0.118589 | **0.115929** | 0.6340 | 0.19832 |
| Operated >=60 minutes | 0.069395 | **0.065302** | 0.6193 | 0.10442 |
| Operated >=120 minutes | 0.030689 | **0.025479** | 0.5905 | 0.03437 |
| Direct material cancellation OR operated >=60 | 0.077739 | **0.072061** | 0.5833 | 0.09990 |

**Release verdict: NO PROMOTION.** These full, actually executed numbers are materially weaker than a train-only constant-prevalence risk benchmark on proper scoring rule Brier. AUC discrimination for rare cancellation was below chance. Do not claim accuracy, good calibration, customer readiness or that this improves on the earlier 34-month CatBoost/LightGBM work (different cohort/dates).

## Fixed 10%-per-day advisor research review budget — direct material head
- March eligible flights: 31,917; actual material events: 2,492.
- Reviews: 3,207 (~10% per calendar day, ceiling by day). Captured material events: **389** (15.61% event recall). Missed **2,103**. False review flags **2,818**; precision **12.13%**.
- This model is not sufficiently reliable to drive traveler alerts. Real paired agency costs, waiver/policy availability and prospective lead time were not measured.

## Next honest scientific iteration (without new providers or system complexity)
Use the SAME existing Node training pipeline but separate January fitting, February **intercept-only** probability calibration, March development comparison and April sealed holdout. Calibration changes only the constant logit term and cannot use March development outcomes to fit the correction. It cannot improve AUC/ranking by itself. [Follow-on bounded real-data workflow 50468181401](https://github.com/HKcode22/ReplitTranvr/actions/runs/50468181401) launched; its independent results must be read before any claim that calibration improved Brier. No new token, secret, source, database or deployment.

Original explicit run artifacts are ephemeral GitHub 30-day artifacts. Persist measured metrics and digests in this report even after artifacts expire.
