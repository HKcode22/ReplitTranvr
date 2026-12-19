# December 18 Pacific — original-aware C+D PRE wave scheduling

**Evidence baseline:** [run 50451944260](https://github.com/HKcode22/ReplitTranvr/actions/runs/50451944260) 4/4 green; original-main PostgreSQL 16 synthetic 31-flight concurrency verified 7 PRE and rejected 24 via confirmed 40001, all using one original FIDS response. Green is not high usable yield.

**Implemented:** Existing `server/collection/worker.mjs` PRE loop partitions each already-selected bounded page into waves containing distinct `opportunityId` references. One physical FIDS opportunity may have many independent flight×horizon identities; they are processed sequentially in the same wake, while distinct opportunities still execute concurrently. The unchanged POST worker and all no-replay, original cutoff and per-flight status logic remain. No additional role, table, workflow, scheduler, provider request, pool config or retry.

**Tests:** Independent origin tasks begin together even if interleaved with siblings; same-origin writes never overlap; one unknown original PRE does not replay or cancel independently eligible peers.

**Limit:** This is an in-process scheduling optimization. Another GitHub job may process the same FIDS source; the native original application overlay still needs reviewed connection and cross-job load/cutoff verification. There is no production capacity authorization, source rights grant or physical-label qualification. Continue [26-workstream master audit](2026-12-18_PHASE6B_REMAINING_WORK.md), original [Phase 5B](../CURRENT_GOVERNANCE/PHASE_5B.md), [Phase 6B](../CURRENT_GOVERNANCE/PHASE_6B.md), [C+D](../CURRENT_GOVERNANCE/C_PLUS_D_ARCHITECTURE.md), Amendment E and Packet A/B. Exact-head CI pending.

## Real Stage14 comparison added to exact staged main

The same `--connect-stage14-lane-probe` overlays the original native test with 63 independently addressable synthetic source members. First 31 are the previously measured direct concurrent waves; a further 31 independently registered operating-flight IDs are processed one at a time using unchanged native Stage14 SERIALIZABLE SQL, existing V0087 claim+ACK and Packet B writer/readback. The test asserts 31 real SQL-acknowledged, distinct preserved PRE and 31 correct Packet B links; reports p95/p99 and actual held count. Confirmed rollback is **not** silently retried. This is a causal fixture comparison, not authorized production scheduler selection. Pending hosted CI.

### Amendment E/S024 original due-priority repair

The first standalone PRE source wave selected one member per original by scanning past older same-original members. Native protected PRE should preserve original independently authenticated due order and cutoff priority; this approach risked starting later work before earlier signed work. Replace source skipping with contiguous bounded pages, original order preserved, and source-local promise sequencing *within* each page. Different source originals in the same admitted page still run concurrently. This is intentionally more conservative than maximum source fairness. Retain exact selected/processed/verified denominators and per-task unknown state. Tests cover earlier same-source priority and source non-overlap. Original-main T24 has separately been corrected to interleave only exact-equal cutoffs. Neither improvement establishes live safe capacity.

### Exact CI failure repaired

[CI 50455468468](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455468468) failed early in Node syntax-check: a newly added assertion separated by escaped `\\n` text instead of a real newline in `tests/worker.test.mjs`. Corrected the test source parser only. The original deadline-preserving worker implementation and unknown-commit logic are unchanged. Updated exact-head CI pending.
