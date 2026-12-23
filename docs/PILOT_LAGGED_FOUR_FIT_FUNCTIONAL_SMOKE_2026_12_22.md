# End-to-end LightGBM fit preflight — separate from original BTS training

The **actual original-data study** on 21 months of downloaded official BTS samples is [GitHub Actions #51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816). Its source download is independent of this commit, and its original source SHA must be retained for evidence. The source-backed four-fit metrics cannot be declared until that workflow actually fits and uploads a SHA-bound aggregate.

A previously missing engineering assurance is a *fully executable* smoke test for the new `lagged_history_features → rate_features → frozen categorical encoder → LightGBM model.fit → Q1 intercept calibration → raw/calibrated Q2 metrics → exact daily 5/10/20% advisor ranking → paired-day uncertainty` pipeline. Prior small tests verified only lagged feature chronology, and the original-source job is expensive to download before discovering algorithm integration failures.

This new lightweight experiment actually trains **four LightGBM models** (two targets times 23/34 columns) on 5,040 **entirely fictional schedule rows** divided into Q1 2024 history (720), 2025 train (2,880), 2026 Q1 calibration (720), and exposed Q2-style comparison (720). It checks consistent categorical encodings and known-label/unknown denominators, fitted booster structure, predicted probabilities, Q1 calibration and paired raw Brier differences. No source fetch, paid API, customer data, protected dates, model promotion or trained weights upload occurs.

All numbers from these models are deliberately **synthetic software-test values**. They are never presented as actual BTS quality, observed TravelPlex customer utility, or model gains. The exact GitHub CI run and failure must be read before declaring preflight success. The genuine large job remains the sole source for historical ML performance; even that comparison is on an already-exposed Q2 development cohort and not live-eligible without timestamped original data.

## First CI failure and correction

[Original new fitting smoke #51273561800](https://github.com/HKcode22/ReplitTranvr/actions/runs/51273561800) failed with source-month assertion before training. The June 2026 120-day completion cutoff permits December 2025 and the actual feature function returned December. The test had incorrectly expected November (the April 2026 limit). Corrected the test only; retriggered exact-head functional CI. No model.fit was executed in that failed run and no measured ML results are claimed.
