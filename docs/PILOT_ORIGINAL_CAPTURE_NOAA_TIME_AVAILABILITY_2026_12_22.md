# Pilot — original capture-time NOAA source availability audit (December 22, 2026)

## Real bug addressed

The existing prospective manual-schedule/NOAA audit correctly answers **what archived original public NOAA weather bodies could be reviewed at the current audit clock**. However it previously offered no separate denominator for **what was actually durably available at the operator's original T−6 or T−2 schedule-entry moment**. A NOAA original fetched and fsynced seconds after the schedule entry would be counted in a later current-time review, risking a misleading impression that the original input was available at the old horizon.

This addition keeps the existing current-time review unchanged and adds **`originalCaptureHorizonEvidence`** to [`auditNoaaManualJournal`](../scripts/review-noaa-shadow-journal.mjs), using the same SHA-verified original NOAA body and source-issue/durable chronology checks. Each manually entered anonymous schedule version can have separate T−24, T−6, T−2 and T−90 captures. For the *same* version/horizon, the earliest entry wins, so later source acquisition cannot rewrite older missingness. Any future-dated entry relative to audit is excluded; a capture in two overlapping ±15-minute T−2/T−90 bands is explicitly ambiguous rather than counted twice. Prior departed flights may remain in historical original-capture feasibility counts, separately from the current-flight review.

## Deterministic regression

- Manual schedule entered `2026-12-19T23:59:50Z`; NOAA original fetch completes `23:59:59.300Z` and durable readback is `23:59:59.700Z`. At the **00:00 audit clock** the existing review reports one TAF and one METAR source-clock candidate. At **original 23:59:50 capture**, both must be **0**. This is an availability-leakage prevention result, not an improvement in predictive Brier or advisor detection.
- The same schedule may be recorded again at `2026-12-20T03:59:50Z` (T−2). It must retain **both** original T−6 and T−2 captures. The original T−6 NOAA availability stays 0, while the later T−2 TAF can be 1 and the stale METAR stays 0.
- A duplicate later T−6 entry after source arrival must **not** replace the earliest unavailable T−6 entry. Future-dated entries and ambiguous overlapping horizons do not inflate captured-window denominators.

These are **source-free synthetic clock fixtures**, not genuinely observed partner flights or newly fetched weather. They are tested in [`tests/noaa-shadow-journal.test.mjs`](../tests/noaa-shadow-journal.test.mjs). Independent exact-head GitHub CI must pass before considering the engineering change verified.

## Why this matters for TravelPlex and next source work

No later weather receipt can be used to justify an earlier flight-risk prediction. The actual NOAA original captured once has real local fetch and fsync clocks, but an manually entered schedule is **not independently airline-issued**, weather payload issue/rights are not independently authenticated, and real customer T−2/T−6 classification still requires matched lawful schedule identity/version, feature source and genuine later flight labels. This new metric **does not train models, improve accuracy, issue alerts, obtain rights, establish operating-tail assignment or approve customers**. It is designed to protect future real-time model validation from accidental information leakage.
