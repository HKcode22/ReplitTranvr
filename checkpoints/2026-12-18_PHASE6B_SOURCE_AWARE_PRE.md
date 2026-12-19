# December 18 Pacific — original-aware C+D PRE wave scheduling

**Evidence baseline:** [run 50451944260](https://github.com/HKcode22/ReplitTranvr/actions/runs/50451944260) 4/4 green; original-main PostgreSQL 16 synthetic 31-flight concurrency verified 7 PRE and rejected 24 via confirmed 40001, all using one original FIDS response. Green is not high usable yield.

**Implemented:** Existing `server/collection/worker.mjs` PRE loop partitions each already-selected bounded page into waves containing distinct `opportunityId` references. One physical FIDS opportunity may have many independent flight×horizon identities; they are processed sequentially in the same wake, while distinct opportunities still execute concurrently. The unchanged POST worker and all no-replay, original cutoff and per-flight status logic remain. No additional role, table, workflow, scheduler, provider request, pool config or retry.

**Tests:** Independent origin tasks begin together even if interleaved with siblings; same-origin writes never overlap; one unknown original PRE does not replay or cancel independently eligible peers.

**Limit:** This is an in-process scheduling optimization. Another GitHub job may process the same FIDS source; the native original application overlay still needs reviewed connection and cross-job load/cutoff verification. There is no production capacity authorization, source rights grant or physical-label qualification. Continue [26-workstream master audit](2026-12-18_PHASE6B_REMAINING_WORK.md), original [Phase 5B](../CURRENT_GOVERNANCE/PHASE_5B.md), [Phase 6B](../CURRENT_GOVERNANCE/PHASE_6B.md), [C+D](../CURRENT_GOVERNANCE/C_PLUS_D_ARCHITECTURE.md), Amendment E and Packet A/B. Exact-head CI pending.
