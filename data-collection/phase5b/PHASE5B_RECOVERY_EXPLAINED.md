# Phase 5B — why we paused, what went wrong, and how we resume

> Teammate reading aid, December 6, 2026 Pacific. This is a navigation/explanation layer, not a second authority register, a release gate, a new approval, or a declaration that all production/scientific evidence is complete. For current status and evidence use [master issue #413](https://github.com/HKcode22/ReplitTranvr/issues/413), [the canonical recovery register](../phase6/RECOVERY_REGISTER.md), [the S register](SIMPLIFICATION_REGISTER.md), and [closure matrix](closure-matrix.json). Historical statements inside the source entries are dated evidence, not present instructions.

## Executive explanation for teammates

Phase 6 is the original 31-day aviation data-collection study. It is meant to create valid flight-level pre-event observations (PRE), later observations/targets (POST), and lawful derived research evidence for Phase 7. A green workflow, raw provider row or request reservation is not itself a usable flight. Phase 5B is a temporary engineering recovery and simplification effort, not a new scientific gate, replacement study, or requirement to obtain a complete dataset before collecting it.

The early Phase 6 problems were not one bug. The system had a combination of native clock delays/cancellations, source response and identity limitations, restricted database actor failures, incomplete cutoff-safe PRE and witness integration, and excessive release/approval orchestration. Some original windows were lost; repair only future eligible work. No reconstruction or backfill of original observations is allowed.

## Vocabulary and data flow

| Term | Meaning |
| --- | --- |
| D1–D31 | Original study-day indices in the signed calendar, not tests or failure tiers. Each day has a frozen service/window schedule; draw and preparation occur before the service day. |
| Draw | Select the original four airports using the approved sampling design and prior available feedback; preserve four immutable selected slots. Not paid provider collection. |
| SOURCE / FIDS | Actual authorized flight information request and preserved source original. Prepared templates, reservations, HTTP responses and bound originals are distinct. |
| T24 / T6 / T90 | Original prediction horizons 24 hours, 6 hours and 90 minutes before the specified reference. PRE must preserve the actual available information within applicable signed cutoffs. |
| PRE / Stage14 | Original cutoff-safe prediction input and durable task/feature preservation, with exact membership and signed clock. |
| Packet A / Packet B | Temporary operational source custody versus lawful derived research preservation; retention and rights differ. No indefinite raw retention. |
| POST / settlement | Actual later eligible outcome observation and same-original settlement. Schedule-revision and physical gate-out are different targets. |
| Independent witness | Separately authorized actor/proof tied to exact signed original bytes and clock; not an assistant's claim or an ACK. |
| Relay / native cron | Independent clock wakes GitHub-hosted workers; native GitHub schedules also exist. A wake/HTTP ACK, job execution and successful original scientific observation are three different things. |
| STOP / no replay | Stop affected scopes when rights, budget, identity or uncertain effects require it; never repeat an uncertain paid attempt or commit or retime an expired observation. |

Flow: signed calendar -> original airport draw -> nonpaid SOURCE preparation/publication -> authorized SOURCE acquisition -> authenticated original review/witness -> cutoff-safe PRE and lawful Packet B -> authorized original POST -> independent settlement -> retention/Phase 7 assessment. Optional context may be missing under the adopted design; genuinely required identity, clocks, authority and evidence cannot be fabricated. The original 20/5/6 split, signed bytes, budget, Packet A/B, C+D and A/B/C/D1/D2/E remain authoritative.

## Why Phase 6 was paused and why recovery took so long

- November 3–5 earlier Gate5 evidence: missed T24 schedule, idle PostgreSQL disconnect, expired foreign owner interference and native identity assumptions. [Gate5 incident](../phase4/2026-11-03_GATE5_G5A_MISSED_T24_REAL_ACTIONS_RECOVERY.md), [identity repair](../phase4/2026-11-05_G5A_IDLESS_OPERATOR_CRITICAL_SCIENCE_FIX_NEXT_COHORT.md). These incidents inform the recovery, not a claim that the current route repeats them.
- November 23–27 early Phase 6: missing initial admission/draw settings, actual HTTP no-content and 429, restricted actor/sequence/trigger and migration problems, original identity shape rejection. The dated Day2/3/4 owner audits showed original bindings or member observations but no linked cutoff-safe PRE in the inspected scopes. Counts of members are not distinct flights; unknown responses are not zero yield. See [source/queue audit](../phase6/checkpoints/2026-11-26_0152_PST_PHASE5B_OWNER_CENSUS_AND_QUEUE_REPAIR.md), [pacing incident](../phase6/checkpoints/2026-11-25_1549_PST_T6_SOURCE_RESPONSE_AND_PACING_INCIDENT.md) and F003/F005/F010/F017/F026/F027.
- November 28–December 1: the owner paused ordinary collection; repeated bounded original pilot efforts encountered admission, clock and custody problems. Dec1 actual WSSS writes were quarantined and other peers missed; exact suppressed exception unknown, but the deterministic missing authenticated roster handoff was reproduced (F060). [Day8 recurrence](../phase6/checkpoints/2026-12-01_2028_PST_DAY8_R3_PRODUCTION_RECURRENCE_AND_SIMPLIFICATION.md).
- December 3–5: protected same-original standalone PRE issuance, custody, Stage14, independent proof, POST planning and settlement were integrated and tested with real restricted disposable PostgreSQL 16: [upstream 13/13 and downstream 16/16 (verified Dec4 register checkpoint)](../phase6/RECOVERY_REGISTER.md#december-4-2026-1828-pst--final-f-tier-evidence-reconciliation), [PR #1017](https://github.com/HKcode22/ReplitTranvr/pull/1017). This is significant engineering closure, not actual paid original settlement.
- December 5–6: #1044–#1050 simplified retention, nonpaid draw, grouped counts, shared admission gates, restricted reader lifetime, daily review cleanup and legacy workflow triggers. [Final runtime gate checkpoint](checkpoints/2026-12-05_FINAL_RUNTIME_GATE_CONSOLIDATION.md). [Relay #40](https://github.com/HKcode22/TravnrClockRelay/pull/40) removed an obsolete approval prerequisite from fixed lease renewal and passed postmerge relay tests.

### What we got wrong in the process (lessons, not unproved attribution)

1. We sometimes conflated binary failure acceptance with engineering completion. That made a repaired family with missing future scientific evidence look like unfinished coding and led to repeated investigation. Keep ENG_CLOSED, DEPLOYED, VALIDATION_PENDING and actual scientific acceptance distinct.
2. Admin/mocked or isolated helper tests were insufficient for actual restricted integration. Prefer real restricted PG16 execution and actual caller regressions, not another helper-only framework.
3. Native cron success, ACK, a reserved request, HTTP status, member count, a paid original, a cutoff-safe PRE and settled evidence were confused. Every claim must use its actual evidence boundary.
4. Duplicate policy predicates, repetitive cutovers, stale helper pins, broad preflight and obsolete callback/publish requirements created false holds or unnecessary work. Reuse the existing mechanism, keep one candidate, retain required safeguards and eliminate obsolete prerequisites.
5. Operational recovery and scientific sampling/outcomes are different. A repair cannot recreate elapsed windows, certify missing physical gate-out, broaden a frozen target, or turn schedule revision into the physical label. Preserve honest missingness.
6. Running repeated optional trials after the relevant code was already tested wastes opportunities. Only run tests for actual changed code and authentic applicable admission; prospective evidence belongs in lawful Phase 6, not in a new series of rehearsals.

## December 6 launch-first disposition

Snapshot: application main `6c86f109ad0a3eaf943af46de70a4ea3947332c9`, relay main `d71a084b7c1d17ed6cb4f8ecbcbe792b96aacf6a`. [#1050](https://github.com/HKcode22/ReplitTranvr/pull/1050) exact head 12/12 PR workflows succeeded; [relay #40](https://github.com/HKcode22/TravnrClockRelay/pull/40) deployed. Current issue records exact coordinated adoption and owner budget/account readbacks. As of the inspected current main: 24/60 binary F closures, 36 not fully closed (7 P0, 16 P1, 13 operational); 227 I, 224 T, 10 C, 38 S. Known repairs for all 36 have scoped engineering or technical decision closure, not exhaustive proof of all future execution. See [tier guides](README.md).

The latest heartbeat [47728176813](https://github.com/HKcode22/ReplitTranvr/actions/runs/47728176813) reported native staleness and pending independent retention at about 17:19 PST. That exact [backstop 47728271961](https://github.com/HKcode22/ReplitTranvr/actions/runs/47728271961) subsequently succeeded both real jobs; primary/private/P7 due counters zero, no deletion STOP; backupOrPitrVerified=false. This reconciles the pending observation, not native scheduling or nonempty deletion acceptance. Do not rerun the successful backstop merely to make a historic heartbeat green.

Workstream A: one current branch `phase5b/20261206-early-draw-transaction-cleanup` for S026/S037/C009. It contains the early draw read-only snapshot cleanup and uncertain COMMIT quarantine, the teammate guide, and the active later-PRE reporting correction (a resolved HOLD also makes aggregate commit counts potentially incomplete). Code complete; applicable exact hosted CI and coordinated adoption remain pending. No separate source release, additional collection demonstration, new gate or new scientific approval. Finish the actual changed scope and stop optional cleanup from blocking lawful launch.

Workstream B: actual selected protected SOURCE/PRE/POST admission, genuine rights/authority, current budget/STOP, original windows, managed C010 recovery configuration, S024 actual timing fit and separately applicable paid GO. Existing conditional commission, account readback, ledger, schema, relay adoption and retention need no repeated rehearsal. Current protected paid routes remain paused; automatic nonpaid preparation/retention remain existing safeguards.

### S024 timing disposition
Retain the reviewed original 3-minute early PRE window and 8-minute lookahead (11-minute routing visibility) as the default. A 10-minute nominal wake cadence leaves at most one minute in worst phase alignment before runner/hydration/commit overhead; observed idle wake is not active fit. Use the existing prearmed/bounded route where it can satisfy the original exact cutoff. The existing V0123–V0125 prospective 15/15/5-minute alternative is implemented but not adopted; do not enable it without actual applicable independent prospective review and signed binding. If actual selected route cannot fit, refuse the affected observation or obtain a lawful prospective amendment. Do not retime, weaken original cutoff, manufacture signatures, create a new scheduler or claim full fit from arithmetic alone. This is a recommendation/decision on the operating approach, not a signed timing amendment.

### What D12, D13 and D14 mean
These are original study-day indices, not extra tiers or tests. D12/D13 draws are already committed. Their ordinary nonpaid preparation is time-bound, opening Dec6 23:45 PST and Dec7 03:45 PST respectively. D14 original draw opens Dec6 20:00 PST and closes exclusively Dec8 19:15 PST; first SOURCE Dec8 19:45 PST. These dated facts are from [current issue](https://github.com/HKcode22/ReplitTranvr/issues/413), not dispatch authorization. Avoid any optional/manual rehearsal or repeated original draw. Preserve existing safety and ordinary authorized preparation; if an eligible actual draw is declined or missed, record that fact and never backfill, substitute or retime. No extra manual work solely to demonstrate future tier acceptance.

### Fastest correct route
1. Finish exact changed-code CI and authorized coordinated adoption, not parallel candidates or arbitrary reruns. Keep main stable until applicable owner controls are satisfied.
2. Resolve S024 applicability and managed recovery through existing controls, not new mechanisms.
3. Use only actual applicable prospective protected admission and current account/ledger/STOP checks; do not require duplicate commissioning or a complete month's evidence before launch.
4. Resume only with separately applicable paid authority and within eligible original signed windows. During Phase 6 collect real source, PRE, witness, POST/settlement, timing, missingness and retention evidence. Preserve all original failures and closures.

Replit: current plan amendment retires historic Gate0.5/Gate4 webhook/publication prerequisites for the ordinary GitHub REST route. [Current plan](../plans/V3.9_DataCollectPlan_CURRENT.md), [AGENTS](../../AGENTS.md). Existing GitHub, protected Actions, PostgreSQL roles and independent clock suffice; old account recovery or republication is not required. A real separate webhook route still requires its own valid destination, authorization and custody.

## Source of truth and reporting

The [master issue #413](https://github.com/HKcode22/ReplitTranvr/issues/413) is the current timestamped operator checkpoint, [recovery goal](SCIENTIFIC_RECOVERY_GOAL.md) and [runbook](RUNBOOK.md) define work scope, [current contract](../plans/V3.9_DataCollectPlan_CURRENT.md) and signed authorities govern scientific/operational boundaries. The F/I/T/C register and S ledger contain exact evidence and historic dispositions. This guide explains them; it cannot override them. Record actual code/test/adoption results and blockers with UTC/Pacific dates; no new gate, ID, scientific approval or paid authorization.
