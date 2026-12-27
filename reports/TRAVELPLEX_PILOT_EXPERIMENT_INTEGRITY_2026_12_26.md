# TravelPlex pilot — supervised collection and measurement integrity, Dec 25 Pacific / Dec 26 UTC

**Scope:** HKcode22/ReplitTranvr, pilot only. Parent 3d62de4716bbfe22960e04e9526040766c1d4a7d. This continuation focuses on real operational and scientific correctness before any approved paid shadow. No UV022, main, deployed runtime, customer data, protected labels, paid provider calls, or model weights changed.

## Executive release decision

**LIVE_CUSTOMER_HOLD.** This batch closes reproducible local software defects, not live commissioning. The exact prior offline [run 51902888489](https://github.com/HKcode22/ReplitTranvr/actions/runs/51902888489) passed 900/900 native tests and canonical checkpoint validation. The earlier [public FAA source run 51902452453](https://github.com/HKcode22/ReplitTranvr/actions/runs/51902452453) independently preserved 15 original bodies (184,107 bytes), 13/13 detail identities, 7 events and 51 operations plans within its bounded two-day scope. FAA success is not airline source admission or a real flight forecast.

## Defect and repair register

| ID | Before | Implemented / test evidence | Remaining |
|---|---|---|---|
| EXP-01 | Overall unit cap checked only between cycles; retry and later calls could move above it within one cycle. | Both sampler and child feed wrap the same local reservation ledger and check remaining total before each charged adapter attempt. Regression starts at 8/10 units across two UTC days, receives one simulated 503 (2 units), refuses retry and restarted adapter before transport. Total remains 10. Unsafe integer total refused. | Actual provider/account-wide quota and other consumers remain external; existing local exclusive lease is not a distributed quota. |
| EXP-02 | Invalid state JSON could silently become fresh eight-day state; missing state after prior paid work could reset spend period. | Shared check/run state readback refuses corrupt/null/inconsistent/expired/terminal state and missing state with prior paid ledger or score directory. State saved by temporary file and rename. Tests cover missing, altered clock, previous failure and expiration. | Object Storage recovery and crash consistency are not commissioned; owner must use isolated data directory and verify actual restored state and ledger. |
| EXP-03 | Supervisor acquired exclusive supervisor lock after restoring backup, so two starts could restore concurrently. Early stop bypassed normal retention tail and final backup failure was swallowed. | Lock acquired before restoring. Final retention check executes on early loop exits, and final backup failure is persisted with nonzero exit. Skip backup after retention failure. | No real Replit restore or purge trial; local lock does not guard another VM. |
| EXP-04 | Child feed loaded private booking index together with sample watchlist despite describing experiment as schedule-only. | Supervised child uses only its generated schedule watchlist; ordinary separately approved feed path unchanged. No actual booking index opened in this run. | Independent customer trial approval still required. |
| EXP-05 | Sampler treated unavailable/partial/wrong-airport board as a possible empty response, selected first conflicting flight version, used earlier selection clock. | Reuse existing strict board shape/airport-scope validator. Merge original-shaped leg versions and exclude conflicts/uncertain cancellation; use actual current clock at selection. Regression rejects same-flight schedule contradiction in both input orders. | Current paid airline boards, full eligible roster, actual source timestamps and tail assignment unverified. |
| EXP-06 | Secondary calibration report counted first duplicate, mixed models, and unknown DOT label as false warning. | Share primary grader's identity/conflict admission; quarantine known conflicting frozen hashes. Withhold mixed-model pooled calibration/alert tables, separate unknown label counts and confirmed negative warnings. Test duplicate, conflict, invalid identity, unknown outcome, mixed digest and reverse-order invariance. | Real qualified final labels and representative denominators missing; secondary report remains descriptive, not independent gate-out truth. |
| EXP-07 | Invalid zero/fractional timing/count settings or duplicate airports could produce nonsensical collection plans. | Shared capacity preflight validates positive integer days/ticks/counts/failure threshold, bounded planned roster and unique airports. Tests refuse zero tick and duplicate airports. | Actual approved experiment scope and budget remain owner-controlled. |

## Scientific and engineering milestones

- Prior evidence: 162 verified full historical research fits plus 4 separately accounted calibrators. No new full fit in this batch. T24 coverage hold retains its fixed 100-per-role positive floor; 355/14/132 is not sufficient. No exposed cohort rerun merely to increase training counts, no sealed April 2024 outcome access, no model promotion.
- Targeted experiment regressions: 15/15 local checks including four new test groups. Existing focused live feed/grading regressions passed before the final additions. See the exact new commit's CI for full integrated evidence.
- Existing FAA bounded source success, historical NOAA/SPC and team-model proofs remain intact.
- Previous tier census 342 verified /107 in progress /17 open /3 blocked (469 total). This is a dated engineering register, not percent customer readiness. This batch changes no tier status without appropriate evidence.

## TravelPlex readiness and deadline work

| Release-critical area | Status | Exact next evidence |
|---|---|---|
| Core pilot offline build, existing advisor/model integrations | Parent verified; new batch pending exact-head hosted CI | Native test totals and preview/team workflow results for new SHA |
| Authentic current public FAA | Bounded source verified | Independent airline/aircraft source and contractual rights; do not repeat FAA download without purpose |
| Prospective source coverage and 16-feature/target/horizon science | Incomplete | Original issue/receipt times and correct flight version at cutoffs, independently matched later outcomes |
| Licensed paid experiment | Local protections improved, not commissioned | Owner verifies current quota and approved retention/derived-work rights, isolated private storage, actual supervised deployment and ledger readback |
| Provider retention / backup | Local purge tests only | Confirm rights for frozen per-flight source extracts and grade timing fields; existing backup allowlist is NOT proof all nested contents qualify as retainable derived works, or that remote deletion/readback is compliant |
| ML live calibration and customer benefit | Not established | Genuinely prospective matched observations, comparison against frozen incumbent and honest unknown/miss denominators |
| TravelPlex human operation | HOLD | Written sponsor/rights, opt-in approved travelers, support workflow and actual fare/waiver/seat facts; human-only decisions |
| Customer release | HOLD | Real acceptance, no fiction/synthetic fallback offered as actual customer deliverable |

Science freeze Dec 27 at 6 PM PST; engineering/evidence freeze Dec 28 at 8 PM PST; hard readiness delivery Dec 28 at 11:59 PM PST. No deadline can manufacture source coverage or partner consent. The planned eight-day shadow experiment cannot finish by Monday if begun now; keep its separate prospective evidence lifecycle honest.

## Owner-side read-only preflight

In the pilot-only Replit checkout, verify branch and clean working tree. Use `git fetch origin pilot` and `git merge --ff-only origin/pilot` only after branch confirmation. Then `node scripts/live-experiment.mjs --check` and `node scripts/live-experiment.mjs --report`. No paid acquisition from those commands; configured backup check may list the authorized object storage prefix. Do not paste tokens, credentials, private itineraries or raw source originals in chat. Do not start the paid run merely because local flags or a synthetic test pass. Report any refusal, corrupted state or rights ambiguity; do not delete ledgers or reset the clock to clear a refusal.
