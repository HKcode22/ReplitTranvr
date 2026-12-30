# Cycle 2: analysis plan written before any outcome is seen

Written Tuesday, December 29, 2026. The first Cycle 2 flight request is Tuesday, January 5, 2027, so
nothing in this plan was chosen after looking at Cycle 2 results. Git history carries the date.

Why this file exists: Phase 6B section 3 requires target coverage, minimum sample sizes and the handling of
missing data to be written down before protected outcomes are examined. Changes after January 5 are
allowed only as a new dated section at the end, saying what had already been seen.

## 1. What is being predicted

- **Primary label:** `provider_schedule_revision_abs_ge_15_min` at the 6-hour record: did the provider's
  scheduled departure time move by 15 minutes or more, read at first scheduled time plus 2 hours.
- **What it is not:** actual departure delay. No actual gate-out time is available from this source, so
  Amendment E's preferred target cannot be built in Cycle 2.
- **Known weakness:** this label is expected to be rare. One earlier measurement found 0 positives in 36
  flights. If it is very rare, a model cannot be shown to be better than always saying "no". That is a
  result to report, not a reason to change the label after looking.
- **Backup signal, decided now:** the same outcome response carries the provider's departure estimate. One
  word per record is kept in the label notes table: whether it was 15 minutes or more after the recorded
  schedule, and whether the flight had left (`PROVIDER_DEPARTED_LATE`, `PROVIDER_DEPARTED_NOT_LATE`,
  `PROVIDER_PENDING_LATE`, `PROVIDER_PENDING_NOT_LATE`, `PROVIDER_ESTIMATE_ABSENT`). It is an estimate, not
  a measured departure time. It may be analysed as a secondary target, reported separately and never merged
  into the primary label. If the primary label has too few positives for section 4, the secondary target is
  the one modelled, and the report says so in its first line.
- 90-minute records carry no label. 24-hour records are not collected in Cycle 2.

## 2. Splits

| Split | Run days | Use |
| --- | --- | --- |
| train | 1 to 20 | fit anything, including imputation values, encodings and pretraining |
| validation | 21 to 25 | choose features, models, thresholds; calibrate |
| test | 26 to 31 | sealed; opened once, after the model and threshold are fixed |

Splits are by study day, which each record carries. Rows are never shuffled between them. All horizons of one flight stay on one day.
Losses keep their day: a failed day is reported as missing and is never replaced by a later day.

## 3. Counts to report, per day, slot, horizon and split (slot from the daily report)

planned requests, requests sent, responses stored, members in each response, records enrolled, records
preserved on time, records labelled, and records without a label by recorded reason.

| Ratio | Definition | Target |
| --- | --- | --- |
| request coverage | sent / planned | 0.90 or more (the daily alarm uses this) |
| storage coverage | stored / sent | 0.90 or more |
| preservation coverage | preserved on time / enrolled | 0.90 or more; the alarm fires under 0.50 |
| label coverage | labelled / preserved 6-hour records | no target; report it |

A missed target is reported, never used to drop data. Unknown denominators are reported as unknown.
Report both rows and distinct flights: two horizons of one flight are not two independent samples.

## 4. Smallest sample that supports a claim

| Claim | Needs |
| --- | --- |
| fit and tune a classifier | 2,000 labelled training rows and 500 validation rows, with at least 100 training positives |
| report test performance | at least 100 positives and 100 negatives in test (Vergouwe et al. 2005 suggests this floor for validating a model) |
| compare subgroups (airport class, region, day) | at least 30 positives in each group compared |

Below a row, the result is labelled "exploratory only". The honest outputs are then the base rate with its
interval, and data quality tables.

## 5. Models and metrics, in the order tried

1. Base rate from training days.
2. Rate by airport class and local hour, smoothed toward the base rate.
3. Logistic regression with missing indicators and median imputation.
4. Gradient boosted trees (XGBoost), same inputs.

Anything more complex is tried only if step 4 beats step 2 on validation.

Metrics: Brier score (lower is better), log loss, precision-recall AUC, reliability curve and expected
calibration error with 15 bins. Accuracy is not reported alone: with a rare label it looks high for a model
that does nothing. Uncertainty comes from a bootstrap that resamples whole study days, 1,000 times.

A second check holds out whole regions (`origin_world_region`, within training days) to see whether the model
works somewhere it has not seen. Records hold no airport identity, so single airports cannot be held out.
Coverage by airport and slot is counted from the daily report, not from the records; airport class in the
records is `origin_size_class`. Results are also reported by identity tier (`identity_conditional`).

## 6. When a label is missing

A missing label never means "on time" or "no change". The row stays in the dataset with its reason.

**First, find out why it is missing.** Compare labelled and unlabelled rows on every input, by split.
If they look different, the missingness is not random and results apply only to flights like the labelled
ones.

**Then, in this order:**

| Method | Plain meaning | Use it for | Limit |
| --- | --- | --- | --- |
| Complete cases with a missingness report | train on labelled rows, say who is left out | the default | biased if missingness is not random |
| Inverse probability weighting | predict which rows get a label, then give under-represented kinds more weight | missingness explained by recorded inputs | cannot fix causes that were not recorded |
| Bounds | recompute results assuming every missing label was positive, then negative | showing how much missing data could matter | the range can be very wide |
| Self-supervised pretraining | hide some inputs and train a network to guess them, using rows with no label; then reuse it for the small labelled set | many unlabelled rows, few labels | often does not beat boosted trees on tables; keep only if validation improves |
| Semi-supervised (pseudo-labels) | label the unlabelled rows with a confident model and train again | labels missing at random | amplifies the model's mistakes and hides bias; never for test rows |
| Positive-unlabelled learning | treat unlabelled as "unknown", not "negative" | if only positives can be confirmed | needs an assumption about which positives get observed |
| Survival analysis | model time until an event, keeping flights not yet observed as censored | delay times from a source with timestamps | needs real outcome times, which Cycle 2 lacks |

**Unsupervised methods** (clustering airports or days, anomaly detection) need no labels. They help find
data faults and regimes. They do not predict delay on their own, and a cluster is not a label.

**Other label sources**, kept in separate columns and never mixed with the primary label:
US Bureau of Transportation Statistics on-time data (actual departure delay, US flights, published months
later) and weak labels from the provider's revised departure time. Each needs its own rights check.

**What none of these can do:** make a test set. Claims of accuracy need real labels on sealed test days.

## 7. What is decided later, on training and validation days only

Which extra inputs to keep, how to encode categories, the decision threshold (from the cost of a missed
delay against a false alarm), and whether any method in section 6 beyond complete cases is used.

## 8. Settings fixed before any model (added December 29, 2026; no outcome had been seen)

This covers f.8 section 13.6.

- **Rolling development folds**, inside training and validation days only. Each fold trains on every
  earlier day and scores the next block: train 1 to 10 score 11 to 15; train 1 to 15 score 16 to 20;
  train 1 to 20 score 21 to 25. Test days 26 to 31 appear in no fold.
- **Unseen-region check:** each `origin_world_region` with at least 30 labelled rows in days 1 to 25 is
  left out in turn. A region with fewer is reported with its count and no score.
- **Unseen airport, route and aircraft checks** cannot be run: records hold none of the three. This is
  reported as a limit, not replaced by another split.
- **Age of information:** error is reported in these buckets of `reading_minutes_before_cutoff`: under 5,
  5 to 9, 10 to 14, 15 to 29, 30 or more. (f.8's buckets run from 10 minutes to 48 hours; readings here
  are all minutes old, so its upper buckets would be empty.)
- **Missing values:** logistic regression uses median imputation with a missing indicator; boosted
  trees take missing values as they are and are also run with the f.8 median-plus-indicator setting.
  Whichever scores better on validation is used for the test.
- **Uncertainty:** 1,000 bootstrap replicates of whole study days, 95% intervals, random seed 20270106.

## 9. When a model may be called usable (added December 29, 2026; no outcome had been seen)

Phase 6B section 3 asks for release criteria, calibration and subgroup uncertainty before outcomes are
examined. All of these must hold on the sealed test days, or the result is reported as exploratory:

1. The sample floors in section 4 are met.
2. **Better than guessing the base rate:** Brier skill score against model 1 of section 5 is above 0, and
   its 95% day-bootstrap interval lies wholly above 0.
3. **Calibrated:** expected calibration error is 0.05 or less. If the base rate is under 0.05, it must also be
   no more than the base rate, so that a model cannot pass by predicting almost nothing.
4. **No group made worse:** in every compared group (section 4 floor of 30 positives), the Brier skill score
   against that group's own base rate is not below 0.

Also reported: Wilson 95% intervals for each coverage ratio and base rate, and the design effect
`1 + (m - 1) * rho` with `m` the mean rows per study day and `rho` the within-day correlation of the label,
so that the effective sample size is stated next to the row count.

## 10. Section 6 as built (December 29, 2026; no outcome had been seen)

`scripts/uv022-phase7b-missing-labels.mjs`, run by the dataset export:

- **Done for Cycle 2:** complete cases; a list of inputs on which labelled and unlabelled rows differ
  (standardised difference above 0.1); the lowest and highest possible positive rate; inverse probability
  weights (logistic model fitted on training days, stabilised, clipped to 0.1 to 10) with the effective
  sample size.
- **Decision:** models are fitted with and without the weights. The weighted one is used only if it is no
  worse on validation. Test days are scored unweighted and, separately, weighted.
- **Not built, and why:** self-supervised and semi-supervised training. They are worth trying only when
  unlabelled rows far outnumber labelled ones and a boosted-tree baseline exists to beat. Revisit after
  Cycle 2's counts are known.

## 11. Two comparisons from the data plan (added December 29, 2026 Pacific; no outcome had been seen)

f.8 section 13 asks for these and they were missing above.

- **Persistence baseline**, fitted before the models of section 5 are compared: a logistic regression with
  one input, `previous_hour_late_share_pct` from the same departure board (how late this airport has just
  been running), with its missing indicator. A later model must beat it on validation to be worth keeping.
- **Does the model learn flights, or how we collected them?** The chosen model is refitted without the
  inputs that mostly describe the collection (`reading_minutes_before_cutoff`, the quality flags, the
  board size and coverage counts, and the live-data indicators). Both results are reported. If most of the
  skill disappears, the result is reported as dependent on the collection method.
- **Not applicable to Cycle 2:** minute-error targets, 90% delay intervals and the airborne model, because
  there is no actual-time label. Unseen aircraft, airport and route checks are covered in section 8.

## 12. Learning curve against cost (added December 29, 2026 Pacific; no outcome had been seen)

f.8 sections 14 and 17.1 ask for the value of each extra unit of data. The model chosen on validation is
refitted on the first 5, 10, 15 and 20 training days. For each step the validation score is reported with
the number of distinct flights, records per horizon and provider units used up to that day. Credits and
rows are never treated as the same thing. The test days are not used for this.

## 13. Window shape (added December 30, 2026; no outcome had been seen)

f.8 section 13 asks whether a model has learned flights or only how they were collected. Most run days use
one 4-hour window and three use two 2-hour windows. Among days 1 to 25 only, the chosen model is fitted on
4-hour days and scored on split-window days, and the result is set beside its score on held-out 4-hour
days. It is descriptive: with three split days (1 to 3) and two of up to six hours (10 and 11) it cannot support a claim. A group under 30
labelled rows is reported by its count alone.
