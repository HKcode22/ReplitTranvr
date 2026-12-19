# Pilot scientific risks — small, inspectable crosswalk

This is a focused pilot extension of Phase 5B's simplicity philosophy and Phase 7B's science; it is NOT a copy of the UV022 F/I/T/C/S ledgers, Packet A/B, the 31-day signed plan, or C+D orchestration. The pilot has one [contract](PILOT_CONTRACT.md), this risk inventory, one [source-parity audit](FEATURE_PARITY.md) and one [delivery plan](DELIVERY.md).

| Risk | Actual engineering safeguard | Evidence still needed |
|---|---|---|
| Hindsight and leakage | Frozen static input allowlist, date-group chronological partitions, no outcome fields as predictors | True as-of snapshots and issue clocks before any six-hour claim |
| False labels and censoring | Unknown cancellation never becomes known negative; count rejected and missing rows; distinguish cancellations from departure delay | Independently validated live outcome and cutoff |
| Unreliable probability | Validation Brier/log loss vs naive prevalence baseline and calibration bins | Independent later-cohort calibration before customer risk statements |
| Poor alert precision and recall | Threshold tradeoff tables with false alarms and misses; thresholds labelled hypothetical | Cost of missed alerts vs advisor interruptions and fixed customer policy |
| Time and cohort selection bias | Monthly drift, date-block Brier uncertainty, chronological protected test | Further seasons, rare carriers and prospective distribution shift |
| Reporting/coverage bias | Carrier, origin, destination and route subgroup error audits (minimum support) | Evaluate exclusion of small airlines, international, corporate-travel population |
| Wrong scientific outcome | Exact BTS composite target plus documented UV022 16-feature mismatch | No pooling with original study or physical gate-out claims |
| Incorrect storage and rights | Official file hashes, code SHA, 30-day CI model artifact, no customer data or DB writes | Owner-managed persistent registry and customer-specific source rights |
| Failure cascades and CI overload | Small standalone JS classifier, no paid workers/DB, isolated CI checks | Keep tests scoped and do not add a new queue/system until live requirements justify |
| Unprovable customer benefit | Advisor-only preview; waiver, fare, GDS and booking states always unverified | Timestamped approved real feed, 4–5 opt-in shadow flights and workflow comparison |

Status: **HISTORICAL RESEARCH BASELINE, NOT VALIDATED CUSTOMER ALERT SYSTEM**. Regression pass, AUC or sample count alone must never promote this status. Maintain existing pilot risk register instead of creating new tier families; consult original Phase 5B S008/S009/S011/S012/S014/S024/S026 ideas as design references only.

## Pilot tracking
Use [TIERS/REGISTER.md](TIERS/REGISTER.md) as the canonical issue and evidence status table. This document describes scientific risks, not a second closure count. No original UV022 statuses are inherited.

## Strict UTC as-of parser repair — Dec 19
The prospective `qualifyPreIssueEvidence` input gate now refuses civil UTC dates normalized by JavaScript parsing (such as February 30 and hour 24), and rejects sub-millisecond fractional clocks instead of silently truncating their issue order across a cutoff. All supported timestamps remain explicit `Z` UTC with at most millisecond precision and must preserve the exact civil date/time after parsing. This is a pure offline **future adapter contract** with synthetic regression cases; it is not evidence that an independent airline/weather/previous-tail receipt exists, nor permission to train a T−6 model.

## 2026-12-19 correction under engineering test — family source selection
Earlier six-head BST experiments sampled only records whose **composite (cancel or reported ≥15-minute departure delay)** label was observed, then trained individual family models. This can omit otherwise-known cancellation negatives and skew family-eligibility denominators. The new SCHEDULE_ONLY_ALL_OUTCOMES loader samples schedule identities first; per-family cancellation/severity/material nulls remain separately excluded. It permanently quarantines a sampled flight identity with contradicting outcome or schedule features rather than retaining arbitrary first/last versions. The existing historical cohort is not silently rewritten; the scheduled four-month experimental CI must quantify effect. The control still does not solve BTS codeshare correctness, as-of source revisions, geography or actual T-minus prediction.

## Paired Brier date-block uncertainty (development only)
Each family adds a deterministic 320-replicate matched 2024 March service-date clustered bootstrap of the logistic Brier difference versus January-only constant and train-only smoothed carrier/route rate. The 95% intervals represent sampled development blocks, **not** independent prospective flights or a release threshold. Preserve negative and zero-crossing intervals; April stays SEALED. Real run proof remains necessary.

## Training support leakage across separate family denominators
The new schedule-first source population deliberately retains flights with missing delay/cancellation labels, so counting **all schedule rows** as train support for every model would be misleading. The family model now records six distinct train-only carrier/airport/route support catalogs, each built from the rows legally eligible for that head. The scorer abstains if *any* required family's label-qualified support is below the frozen threshold, even if global schedule support is high. Older research artifacts without per-head support continue to identify their support as unverified, never customer-ready. This is an operational honesty safeguard, not independently qualified T-minus coverage; exact CI pending.

## Verified Dec 19 actual source result: correction not a model performance improvement
The four-month sample has nearly complete outcome reporting under the old filter: the corrected outcome-blind cohort selected the identical 120,000 rows with unchanged logistic/constant/smoothed metrics. The new code safeguards generality when future data have missing outcomes; it does not retroactively prove selection bias in Jan–Apr 2024. The 31-service-date paired Brier interval for the direct material head crosses zero, and cancellation's AUC remains below .5 despite a lower Brier. No operational forecast acceptance. Actual run [50475016369](https://github.com/HKcode22/ReplitTranvr/actions/runs/50475016369).

## New bounded delay/outcome cleaning validation (Dec 19)
A finite `DepDelay=999999999` previously passed numeric parsing and became a material event, despite implausible unbounded minutes. The raw-source family backend now treats values outside [-1440,2880] as **unknown operated delay** while keeping independently known cancellation; profiles the rejected count by month on all valid unsampled development rows. These bounds are an explicit research choice subject to sensitivity analysis, not evidence BTS has no legitimate longer multi-day delays. April outcome distribution is not audited. This is engineering source QA only until CI passes.

## Experimental hashed feature interactions: no live admission
An interaction model may appear stronger because its 8,192-way feature hash adds many collinear buckets and collisions. The implementation measures distinct feature tokens and occupied hash bins from training only, uses the identical chronological partitions and known-label per-head restrictions, and preserves the baseline feature variant unchanged. More dimensions or a lower March Brier is not proof of T-minus availability, customer utility or protected April accuracy. Compare fixed 5/10/20% daily review capacity, Brier, log loss, AUC, AP, ECE and by-carrier/month errors before claiming a research benefit.

## Actual Dec 19 feature-ablation and source-bound decision
The matched 2024 March BTS experiment shows **worse six-head Brier and ECE for all five extra hashed interactions** and 75.77% unique-token collision beyond one occupied 8192 hash bin. This proves that adding more static schedule interactions under the existing hash width is not justified on the current development cohort. The new source cleaning excluded six extreme numeric delay values from Jan–Mar all-source census (research bound only, not a universal declaration of source corruption); one selected Jan material/operated label became unknown. Old unbounded Brier results cannot be treated as an apples-to-apples algorithm comparison with this newly cleaned sample. Direct material cleaned baseline Brier .074250 vs January constant .073544; still failing. Real source evidence [50476070226](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070226); complete [science report](../reports/BTS_2024_CLEANED_FEATURE_ABLATION.md). Head-specific future acceptance and truly new prospective time-availability evidence remain OPEN.
