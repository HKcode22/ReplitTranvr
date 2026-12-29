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

## Exposed-development subgroup denominators and sparse-group holds

This is **only** the previously verified original sampled cohort: 51,878 selected scheduled flights over February–March 2026, not a full six-hub source census. For **each** target, the groups `month`, `origin` and `carrier` are different **complete partitions of the same rows**. Their independent group totals must each sum to 51,878 known rows and **1,124 known cancellation** or **5,584 known Material60** events. The source-free pinned ZIP verifier now rejects any missing group, omitted positive, duplicated/incorrect denominator, altered metric set, nonfinite metric or numerical claim where a group has fewer than 20 events or fewer than 20 nonevents.

| Origin | Scheduled exposed rows | Cancel events | JOINT minus FAA cancellation Brier | Material60 events | JOINT minus FAA Material60 Brier |
|---|---:|---:|---:|---:|---:|
| ATL | 10,615 | 254 | −0.000450 | 963 | −0.001884 |
| DEN | 10,582 | 120 | −0.000094 | 960 | −0.001812 |
| DFW | 10,119 | 217 | −0.000346 | 1,203 | −0.002183 |
| LAX | 6,400 | 85 | **+0.000033** | 514 | −0.000577 |
| ORD | 11,977 | 410 | **+0.000080** | 1,744 | −0.001489 |
| STL | 2,185 | 38 | −0.000570 | 200 | −0.004705 |

A positive JOINT-minus-FAA Brier delta is worse for JOINT on that subgroup; even if the aggregate historical Brier/AUC improves, **LAX and ORD cancellation do not show Brier improvement**. This is a descriptive retrospective diagnostic, not a high-confidence site recommendation or a protected selection criterion.

**Sparse carrier cells:** cancellation AS 601 known / 6 events, B6 427 / 16, G4 4 / 0; Material60 G4 4 / 0. Their original model report correctly returns `SPARSE` with `metrics:null` instead of fabricated subgroup AUC or calibrated score. The new verifier enforces exactly that refusal and checks all descriptive candidate metrics for static/FAA/METAR/JOINT/train-prevalence. Actual carriers outside the sampled population and future original live cohorts remain unsupported.

No user-level or flight-identifying predictions were exported in this source-free audit. **Full original BTS all-eligible hub-origin denominator work is separate and still pending**, as are true T−24/T−6/T−90 source issue/receipt clocks, independent prospective evaluation, and TravelPlex partner GO.

**Pinned subgroup verification completed:** [CI 52539807725](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539807725) at `52627636a224e3b03536a7b7ce0e3cce21ff64fd` passed, with source-free readback artifact `18150349783` independently opened. The generated report confirms 2 month, 6 origin and 13 carrier groups; all three groupings sum to 51,878 / 1,124 cancellation events or 51,878 / 5,584 Material60 events and preserve the sparse-cell holds. [Offline CI 52539807711](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539807711), governance and blind promotion guard also passed. Only this **sampled historical subgroup-validation** scope is completed. The source-specific original BTS census is separate and still awaiting real 15-month source readback.

## Confirmed full-original BTS source denominator (separate from the retained sample)

[Completed source-only census CI 52539224579](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539224579), 15 original BTS months, exact aggregate artifact `18154180525`, archive SHA `218b43f84195208ba6fe78845c67d9155c8cf8d2911990758f4f01c792821fad`: **1,892,037** complete source-eligible normalized six-origin flight identities. The original E04 retained national-reservoir subset selected **392,054** six-hub flights, or **20.72%** of that *BTS-source-specific original six-hub identity denominator*. ORD 409,070, DEN 392,305, ATL 388,721, DFW 388,110, LAX 235,062 and STL 78,769. Zero repeated original normalized identities were observed; all 15 original monthly CSV SHA values matched the earlier independently inspected E04 research source receipts.

This closes **only** the original BTS published six-origin schedule-identity population count. It does not establish full airline/agency schedules, any real original T-minus clock, FAA/METAR source rights, live operating flight statuses or prospective outcomes. [Durable aggregate evidence](../reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json), [detailed census method](PILOT_E04_FULL_BTS_ORIGIN_CENSUS_METHOD.md).

## Operational next steps

The sampled-frame audit and selected-cohort label checks are complete and can be checked off narrowly. Keep separate open tasks for a **full eligible six-hub population/unique identity census**, authentic issue/receive timestamps and rights, actual original live airline status/inbound assignment, independent prospective evaluation, and TravelPlex authorized human-advisor acceptance. Do not rerun the full-source expensive study just to regenerate completed historical numbers; use the pinned source-free artifact readback first. No paid AeroDataBox or customer bookings were accessed in this evidence audit.
