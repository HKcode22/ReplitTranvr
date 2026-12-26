# TravelPlex pilot: evidence-backed engineering and customer-readiness decision
**Evidence cutoff:** 2026-12-26T05:26:49.994Z UTC / 12/25/2026, 21:26:49 PST. **Only branch:** `pilot` at exact verified `4a12ff8a99e82c268bb8925250ea98501d2e08e0`. **Live customer decision:** `LIVE_CUSTOMER_HOLD`.

This report is an evidence inventory and owner decision guide, not a live customer acceptance certificate, sales claim, ML uplift report, provider-rights opinion, airline-status feed or permission to spend. A prior development baseline passed at this SHA. Only subsequent exact-head CI can qualify any later edits.

## What was actually delivered and independently verified

1. **FAA original collection was repaired against real public source evidence.** Old HTTP-200 source attempts retained 0/6 originals due legacy text decode. A subsequent original capture retained 16/16 but rejected six detail pages. Offline forensic inspection of artifact #17894535013 traced those to five valid `DCCOPS.lxstn35` Operations Plan footer signatures not handled by the parser, and one route-only `ROUTE RMD` mistakenly selected as a risk program. The small bounded parser/routing fix preserved all date/number/header/unknown checks.
2. **Source verification after repair:** [FAA #51902452453](https://github.com/HKcode22/ReplitTranvr/actions/runs/51902452453), exact `3f3aae7443674bff3c5e21c4477f06a2b62cd868`, passed 9/9 source tests; independently downloaded artifact #17894536084 and SHA-256 checked all 15 original HTML bodies. ZIP SHA-256 `69ec7bb1a247aa1cdec8eec875bcade1bd16a3650c26c1d453b44e8742d8e04e`, 55,017 bytes. Manifest: 15/15 HTTP-200 originals, **184,107 original bytes**, **13/13 original detail identities pass**, seven event rows, 51 plan rows, zero parser failures, `parser.complete=true` *for the bounded currently queried FAA public list/detail scope only*. No flight identities, paid provider calls, commercial rights, actual customer predictions or model promotion.
3. **Full exact-head software proof:** [offline #51902736965](https://github.com/HKcode22/ReplitTranvr/actions/runs/51902736965) at `4a12ff8a99e82c268bb8925250ea98501d2e08e0` completed SUCCESS: **900/900 Node tests passed, zero fails**, canonical progress index verified. [Raya/Mahid synthetic integration #51902737072](https://github.com/HKcode22/ReplitTranvr/actions/runs/51902737072) and [registered saved-model preview #51902736984](https://github.com/HKcode22/ReplitTranvr/actions/runs/51902736984) both SUCCESS at same SHA. These are offline/integration/preview checks, **not** permitted TravelPlex pilot outcomes.
4. **Paid shadow-operation safeguards, not activation:** The separately introduced 8-day supervisor is engineered and its independent code reviewed. This continuation strengthened corrupted ledger fail-closed spending accounting, original-receipt retention where clock is unknown/future, configuration retention cap 1–6 days, shared `--check`/`--run` planned-cap and deployment-backup gates, pre-spend retention, and STOP on ongoing backup/retention errors. **No real paid experiment was run and no owner runtime or backup was certified.**

## Readiness stages and missing real obligations

| Stage | Engineering status | Independent acceptance needed before advancing |
|---|---|---|
| S1: historical model research | Built and historically tested (162 prior verified full fits; four calibrators) | No leakage/future cutoff; meaningful untouched newer head-specific paired evaluation and decision-utility lower bounds |
| S2: original FAA scope | Complete for bounded current public list/detail read | Commercial usage/retention permission, independently timed original receipt, relevant flight and airport identity/as-of |
| S3: NOAA METAR/TAF | Prior genuine seven-station original-probe source evidence | Joined to actual independently retained airline-issued original flight schedule at each valid horizon with lawful rights |
| S4: airline/assigned aircraft/true departure version | **NOT VERIFIED** | Licensed supplier, original version issue/publish/receive/durable clocks, operating identity and previous-leg time provenance |
| S5: ML T24/T6/T2/T90 customer prediction | **NOT ACCEPTED** | Source-qualified cutoff features, calibrated authorized model, genuine future outcome/alert measurements and abstention |
| S6: synthetic advisor workflow | Tested internally | No live rules authority or real traveler; no automatic booking or messaging |
| S7: paid data collection / retention infrastructure | Guarded code, uncommissioned | Owner review of provider plan/rights/budget/shared units; restricted app/runtime; live STOP and retention readback |
| S8: TravelPlex real human shadow | **NOT AUTHORIZED** | Written agency sponsorship, 4–5 opt-in travelers, privacy and per-claim human carrier/seat/waiver/fare verification |
| S9: TravelPlex measured benefit | **NOT MEASURED** | Prospective actual eligible cases, alert precision/misses, lead time over permitted existing feed, advisor minutes and safe net benefit |
| S10: live commercial release | **NO-GO / HOLD** | S4–S9 acceptance plus host/security/support and explicit partner/owner GO |

**Do not convert scoped TIERS into a customer-readiness percentage.** Prior verified register: 469 scoped items, 342 VERIFIED, 107 IN_PROGRESS, 17 OPEN, 3 BLOCKED (127 unfinished). These track heterogeneous evidence obligations, not a probability or product completion score.

## Scientific ML evidence and the next lawful training decision

The original historical work records 162 verified full fits plus four separate calibrators. They include mixed and negative observed comparative results, so there is no automatically selected winner. The latest T24 source-variation preflight correctly returned `SOURCE_COVERAGE_OR_VARIATION_HOLD_NO_FIT`: T1440 positive source candidates **355 train / 14 calibration / 132 development** against the **100 in each** fixed minimum; no new fit, no lowering threshold. Current FAA source completeness **today** does not retroactively create past T24 receipts, true airline schedules, or new calibration coverage. Re-running the same exposed cohort or promoting an ensemble based on repeated held-out tuning would not advance customer readiness.

Next legitimate ML run requires a genuinely changed, source-rights-qualified eligible population, preregistered target and horizon, original available-at-cutoff receipts, disjoint chronological calibration/assessment and a fixed advisor false-review budget. Use separate `cancel`, `material60`, legacy `dep15` and DOT definitions; never pool targets or infer live value from historical AUC. The protected April 2024 evaluation labels remain SEALED.

## Real failures and verified improvements

| Failure | Before | After | Accepted boundary |
|---|---|---|---|
| Legacy FAA HTML text decoding | HTTP200 yet 0/6 raw originals retained | 15/15 newer bounded original raw responses independently SHA-checked | Source-only public custody, no commercial/receiver authority |
| Operations Plan source parser | Five valid original dot-suffixed signers rejected | 13/13 scoped detail identities verified and 51 plan rows parsed | No permission to infer flight prediction |
| Non-program routing classification | One `ROUTE RMD` counted as program-detail failure | Routing-only category skipped, full dated list still checked | A skipped route is not a no-delay sign |
| Canonical progress CI | Multiple test-green/checkpoint-failed commits | Exact-head 900/900 tests AND canonical progress check passed | Regression CI is not launch evidence |
| Paid supervisor ledger | Corrupt/missing unit count could become zero budget usage | Malformed/negative/fractional/missing unit count REFUSED | Actual provider bill/shared account still owner-controlled |
| Retention and backup failures | Unsafe retention window or missing original clocks could continue; run ignored check's planned caps | Pre-spend and per-cycle STOP, 1–6-day config, purged unqualified originals, one preflight path | Live protected retention/backup recovery still not commissioned |
| T24 model training coverage | Only 14 positive calibration source candidates | Honest zero-fit HOLD, no fabricated replacement | New truly eligible evidence required |
| TravelPlex customer acceptance | No approved active traveler/partner cohort | Still absent; no fictitious GO | Must obtain real signed sponsorship and prospective outcomes |

## Deadline milestones (Pacific Standard Time)

| Deadline | Current commitment/evidence | Actual decision |
|---|---|---|
| Sunday Dec 27, 2026 **6:00 PM** — science freeze | Preserve existing model/target/cohort, honest coverage failures, raw source SHA and predeclared limits. | No post-hoc promotion or invented as-of. |
| Monday Dec 28, 2026 **8:00 PM** — code/evidence freeze | Exact pilot-only commits, successful SHA-matched CI, a single owner-readable status and synthetic demo only. | Do not substitute source test success for customer proof. |
| Monday Dec 28, 2026 **11:59 PM** — final readiness decision | Demo possible only if its internal synthetic checks remain green; customer trial still external-dependent. | `LIVE_CUSTOMER_HOLD` until individually accepted P0. |

## Owner-side actions that cannot be inferred from code

1. **Agency and travelers:** Secure written TravelPlex shadow-use authorization and explicitly limited consent from 4–5 travelers, identify the human advisor, privacy notice and retention scope. Do not put names, PNRs or emails into GitHub issues or CI.
2. **Licensed flight and rule authority:** Confirm provider subscription/rights, commercial display/retention terms, allowed original airline schedule/status identities, and an operator-approved manual fare/waiver/seat verification mechanism.
3. **Environment and cost:** In the intended Replit pilot checkout only, confirm a clean `pilot` branch and run read-only `node scripts/live-experiment.mjs --check`. Record the **boolean readiness** and missing flags only; do not display API keys, turn on paid switches or execute `--run` until cost/retention/host permissions have been separately verified.
4. **Actual measured proof:** Define paired source/cutoff/prediction/advisor/outcome receipts and a comparator to the current permitted feed. At customer-review time, present false alarms, missed material cases, advance lead time, manual verification minutes, and abstention, not synthetic AUC.

**Current recommendation:** Give the owner a working, regression-tested historical/synthetic demonstration package if authorized internally. **Do not represent Travnr as TravelPlex live/customer-ready before real source rights, consent and measurable prospective performance have been independently accepted.** No other branch, UV022, main, protected database, actual paid source, traveler data, or production deployment was changed as part of this release evidence work.
