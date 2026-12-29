# E04 — Pinned full-year FAA/METAR artifact and source-population audit

**Audited:** December 29, 2026 Pacific. **Branch:** `pilot`. **Scientific status:** verified historical research, not production evidence.

## Exact original evidence and independent readback

- Original full-year 15-month source study: [GitHub CI 52517593943](https://github.com/HKcode22/ReplitTranvr/actions/runs/52517593943) at `113c61343699d7c4489127b04f81b080c7da97a4`; successful eight full native model fits, source receipts.
- Corrected national-sampling-disclosure study: [GitHub CI 52518563368](https://github.com/HKcode22/ReplitTranvr/actions/runs/52518563368) at `ace63889fedaf33ba44cf2d30c03cb499c0e643b`. Both jobs successful; `full-year-rich` wrote eight actual fits and `taf-qualification` separately passed 45 station-month TAF qualification checks (TAF was **not** used in these eight fitted feature sets).
- Exact archived artifact: GitHub ID `18148758218`, name `pilot-e04-full-year-rich`, byte-level ZIP SHA-256 `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`, created December 29, 2026 13:30 UTC, 30-day artifact retention. Audited original archive bytes with an offline Python stdlib ZIP reader; eight saved model text files each matched the recorded model SHA, and target/partial reports matched the top report.
- New reproducibility addition: `scripts/audit_pilot_e04_artifact.py`, its negative tests and `.github/workflows/pilot-e04-pinned-artifact-readback.yml` repeat this **source-free** check on the exact pinned artifact. CI of the new script is pending until it runs at its pushed commit. All existing source files, trained weights and original checkpoint history remain unchanged.

## Population accounting — do not mistake a national sample for a hub census

| Population / role | Count | What it means |
|---|---:|---|
| National eligible original source rows across 15 BTS months | 8,672,760 | Published retrospective valid schedule/identity row count (not unique all-hub flights) |
| National scheduled rows selected under 120,000 per-month cap | 1,800,000 | Fixed **national** reservoir before six-hub filtering |
| Selected six-hub matching schedule rows | 392,054 | Retrospective sampled subset; full eligible six-hub census **not established** |
| Training (Jan–Dec 2025) | 314,050 | Selected sampled six-hub retrospective rows |
| Calibration (Jan 2026) | 26,126 | Separate time role |
| Exposed development (Feb–Mar 2026) | 51,878 | Not an untouched future/prospective cohort |

All 15 BTS source-month receipts are present with original source SHA-256; all 90 station-month METAR receipts are present with SHA-256 and nonzero byte counts. Within this selected cohort, cancellation/Material60 paired target labels were known for all 392,054 rows and target nesting violations were **zero**. That cannot be generalized to all national flights or to unobserved future outcomes.

Source coverage within the **training subset**: 96,531/314,050 origin FAA matched proxy, 231,183/314,050 peer FAA proxy, 314,049/314,050 origin METAR historical observation, and 31,912/314,050 destination METAR (limited to available six-hub stations). Historical proxy presence does **not** establish original receiver timestamps, original schedule-as-of records or permission to score today.

## Eight fitted models — identical exposed-development cohort, calibrated readback

| Target | Variant | AUC | Brier | Average precision | ECE |
|---|---|---:|---:|---:|---:|
| Cancellation | STATIC | 0.653191 | 0.021212 | 0.039006 | 0.009456 |
| Cancellation | FAA | 0.779814 | 0.019813 | 0.147154 | 0.004004 |
| Cancellation | METAR | 0.764058 | 0.020352 | 0.112106 | 0.006929 |
| Cancellation | JOINT | 0.797137 | 0.019633 | 0.172535 | 0.004706 |
| Material60 | STATIC | 0.629857 | 0.094317 | 0.165726 | 0.014047 |
| Material60 | FAA | 0.722735 | 0.084742 | 0.334212 | 0.011226 |
| Material60 | METAR | 0.714382 | 0.086910 | 0.297698 | 0.007342 |
| Material60 | JOINT | 0.740020 | 0.082948 | 0.356225 | 0.002469 |

These are matched retrospective historical development metrics, **not** evidence that the joint models can serve at genuine T−24/T−6/T−90 with as-issued source availability. No promoted model, customer-ready status, independent unseen outcomes, actual TravelPlex acceptance or privacy/rights commissioning is established.

## Fixed all-scheduled reviewer capacity: AUC is not a serving decision

The saved per-target capacity receipts were separately inspected for 59 exposed development dates and the *same 51,878 scheduled flights* (including unknowns if any). Review totals and known positive denominators must remain identical across models; the new source-free `audit_capacity` checks the 5/10/20% grid and captured/false/unknown/missed conservation before accepting the artifact.

| Review share | Fixed review slots | Cancellation STATIC | Cancellation FAA | Cancellation JOINT | Material60 STATIC | Material60 FAA | Material60 JOINT |
|---|---:|---:|---:|---:|---:|---:|---:|
| 5% | 2,625 | 124 | **198** | 195 | 508 | 732 | **743** |
| 10% | 5,215 | 217 | **344** | 341 | 979 | 1,303 | **1,331** |
| 20% | 10,400 | 385 | **533** | 526 | 1,796 | 2,196 | **2,239** |

All are retrospectively *known-positive events captured*, not projected customer outcomes, and reviewer-slot percentages are derived from all selected scheduled flights, not observed positives. The historical JOINT model has better cancellation AUC/Brier than FAA-only, yet FAA-only catches 3 more cancellation events at 10% capacity on the same sampled development cohort. This is a **metric/capacity disagreement**, not evidence of prospective superiority or authority to promote either model. For Material60, JOINT captured more than FAA-only at all three budgets. False reviews at 10%: cancellation FAA 4,871 / JOINT 4,874; Material60 FAA 3,912 / JOINT 3,884. Unknown-outcome reviews in this particular selected historical cohort were zero; future missing outcomes must remain unknown rather than negatives.

The archived 59-date paired-day descriptive Brier intervals for JOINT minus STATIC were cancellation −0.001579 (95% interval −0.003759 to −0.000018) and Material60 −0.011368 (−0.019054 to −0.005655), with 320 bootstrap replicates. They are *retrospective descriptive paired estimates*, not independently matured future assessment, and should not be used as a release policy.

**Pinned reviewer-capacity CI closure:** [CI 52537769926](https://github.com/HKcode22/ReplitTranvr/actions/runs/52537769926) PASS on `33dd82bd6018a854025b85f5ef77437afd3b0b78`, including the new tampering tests; exact offline 52537769943, ML governance 52537769887 and blind gate 52537770055 PASS. The capacity audit is complete for this archived selected cohort, not for future partner cases.

## Operational next steps

The sampled-frame audit and selected-cohort label checks are complete and can be checked off narrowly. Keep separate open tasks for a **full eligible six-hub population/unique identity census**, authentic issue/receive timestamps and rights, actual original live airline status/inbound assignment, independent prospective evaluation, and TravelPlex authorized human-advisor acceptance. Do not rerun the full-source expensive study just to regenerate completed historical numbers; use the pinned source-free artifact readback first. No paid AeroDataBox or customer bookings were accessed in this evidence audit.
