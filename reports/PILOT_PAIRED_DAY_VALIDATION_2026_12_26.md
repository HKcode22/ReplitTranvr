# Paired-day research validation — 26 December 2026

Base `8f12282f5cb9f1f6bcb2036de3e8b26603a3c14c`; current release decision **LIVE_CUSTOMER_HOLD**. This is a research-input integrity fix, not a change to model weights or customer readiness.

## Reproduced failure and correction

The shared `paired_day_ci` helper groups observations by service date and bootstraps those groups for a descriptive Brier difference interval. It checked matching array shapes and at least seven keys but did not establish that those keys were actual calendar dates. Executing the unmodified base implementation with seven valid dates and `2024-02-30` returned eight blocks. Such bad input could inflate the apparent number of independent date blocks or change the bootstrap interval. This demonstration is synthetic; it does not establish that any historical study actually contained invalid dates.

The helper now requires canonical ISO `YYYY-MM-DD` strings representing real civil dates before grouping. It refuses impossible dates, noncanonical forms and missing/non-string values, while retaining valid leap days and existing output keys. Tests cover these cases. Valid dates have the same grouping and bootstrap calculation; no claim is made that the earlier real study result changed. Existing immutable reports and artifacts were not rewritten.

| Work | Verification | Boundary |
|---|---|---|
| Shared Python day-block helper | Seven focused tests passed in the workspace with project-pinned research dependencies. Base defect reproduced separately. | Validation applies when this helper is called; it does not prove upstream source authenticity or retrospective dataset validity. |
| Model pipeline integration | Four small synthetic LightGBM fits and eight synthetic LightGBM/CatBoost fits across two target workers passed their existing smoke contracts. | Synthetic fixtures test code paths only. They are not new real BTS fits, independent holdouts, or measured customer performance. |
| Prior study | Exact-parent documentation commit [offline #51958867823](https://github.com/HKcode22/ReplitTranvr/actions/runs/51958867823) succeeded. Previous [schedule-clock study #51921470912](https://github.com/HKcode22/ReplitTranvr/actions/runs/51921470912) recorded eight real historical fits; [results](PILOT_SCHEDULE_CLOCK_READBACK_2026_12_26.md) remain retrospective. | No completed historical study was retrained or promoted. Prior reported cumulative total remains 170 real historical fits plus four separate calibrators. |

A prior direct GitHub artifact download was blocked; connector retrieval of the existing artifact succeeded, as documented in the prior report. The local environment was provisioned with the repository's pinned research requirements for these tests. The hosted exact-new-commit CI is pending at checkpoint authoring. No public-source acquisition, paid calls, real traveler data, deployment or customer access took place.

## Readiness and next action

The prior schedule-clock ensemble produced cancellation Brier 0.021268 static versus 0.021938 clock and Material60 Brier 0.095159 versus 0.095291 on 51,878 historical development rows; corresponding 10% daily review captures were 194 versus 176 and 917 versus 910. These are exposed retrospective results, not a prospective acceptance test. The next release evidence remains genuine source rights and retained as-of receipts, independent prospective outcomes and calibration, explicit TravelPlex/traveler permission, and commissioned hosting, retention and recovery. Owner coordinates partner and traveler consent; Mahid and Almurtada coordinate AeroDataBox access, rights and retention. Keep paid collection disabled until applicable authorization exists. Deadlines remain experiment freeze December 27 18:00 PST, code/evidence freeze December 28 20:00 PST and delivery December 28 23:59 PST; none establishes missing evidence.
