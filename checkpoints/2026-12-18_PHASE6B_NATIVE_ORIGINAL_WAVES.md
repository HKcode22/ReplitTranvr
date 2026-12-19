# December 18 Pacific — native signed PRE original-aware four-shard coordination

**Baseline verified:** [CI 50452687918](https://github.com/HKcode22/ReplitTranvr/actions/runs/50452687918) all four jobs green. The actual original-main 63-member synthetic FIDS PG16 Stage14 and Packet B test compared 31 concurrently contended attempts (6 verified, 25 confirmed serializable aborts) with 31 distinct source-bound sequential PRE attempts (31 verified, 0 held). The latter recorded p95 9.49ms and p99 10.15ms commit/readback in that run. It is fixture evidence, not live permissible throughput or physical sample.

**P0 engineering:** The standalone UV022 PRE worker already groups same-original tasks. The original *native* scheduled PRE uses four concurrent signed roster shards, each microburst with two sequential Stage14 claims, so collisions **across shards** remained. In `--connect-scheduled-pre`, import `createOriginalWaveCoordinator` and wrap each original `runP5CdGithubPreTick` after signed private roster authentication and DB clock lookahead. Wave identity is the immutable signed manifest + source population GUID, with the original source SHA required and divergent SHAs refused. One single-use promise barrier per source; at most four scheduled shard owners exist. Waiting holds no actual DB transaction or reader session. The original worker runs its own gate/STOP/release checks and due/cutoff SQL immediately before writes. Even if an earlier shard throws, no paid/provider mutation or automatic replay occurs; queued independently eligible current shards recheck STOP.

**Tests:** New original-lanes.test.mjs verifies (1) shared source shards cannot overlap, (2) disjoint originals progress immediately, (3) multi-source overlap cannot deadlock, (4) uncertain commit cannot replay, (5) malformed identity/conflicting original hashes fail before mutation. Exact original-main TS typecheck and CI now exercise the native overlay.

**Limit:** no cross-GitHub-run coordination; no new scheduler, queue, role, DB migration, workload approval or paid GET. The prior original 31-day/f.8 scientific cutoff and Amendment E T6 independence are unchanged. [All 26 remaining workstreams](2026-12-18_PHASE6B_EXECUTION_BOARD.md); [Phase 5B](../CURRENT_GOVERNANCE/PHASE_5B.md), [Phase 6B](../CURRENT_GOVERNANCE/PHASE_6B.md), [C+D](../CURRENT_GOVERNANCE/C_PLUS_D_ARCHITECTURE.md), Packet A/B and [TIERS](../CURRENT_GOVERNANCE/TIERS/README.md). New candidate exact-head CI pending.

### Independent-source fairness refinement

Within each four-shard process, a signed shard potentially includes several source originals. It must not **reserve** source B while merely waiting for held source A. Use ordered incremental lock acquisition (never a cyclic wait) instead of reserving every source up front. The new unit test starts a blocked A, a waiting A+B shard and an independent B; the independent B must complete before A unblocks. Releasing either a success or an unknown error does not replay work. Original Stage14, SQL clock and no-replay unchanged; full safe cross-process scheduling remains open.

### Hosted integration failure and repair

Initial [CI 50453504531](https://github.com/HKcode22/ReplitTranvr/actions/runs/50453504531) failed complete-main overlay at exact patch application because the importer anchor for the new coordinator had already been modified by the earlier proof-isolation patch in the same `--connect-scheduled-pre` step. Fix the correct *post-patch* anchor; no original main source SHA or tests relaxed. This is a code integration correction; scientific outcomes not affected. Candidate CI pending.

### Second hosted exact-patch failure repaired

The first corrected importer exposed a second exact-string mismatch in the original Stage14 call site. Original source has six spaces before `const z=` and seven before `owner:`; the overlay attempted one extra space for each. Corrected both expected anchors, ran the actual complete patching JavaScript against the exact four fetched original-main files in a disposable in-memory fixture and confirmed it produces a native coordinator-wrapped Stage14 call and import. No silent SHA bypass or replacement of main. This is a tested patch-application repair, not yet hosted typecheck or production execution.

### Native same-source SHA conflict refusal

Pin the original SHA to its exact signed manifest+population ID across the four staged native shard calls. If a separately authenticated signed roster would claim the same source ID with conflicting original SHA, refuse before any Stage14/queue claim and preserve existing shared STOP behavior; neither conflict can be repaired by a retry or changed source identity. Keep at most 384 source IDs in this single run (4 × 96 signed packet limit). Separate synthetic regression verifies that the conflicting shard never calls its writer, while the original remains valid. Source rights, clock, measured original body and production admission are still independently required.

### Source identity immutability across asynchronous original-wave wait

Before entering a native source wave, code validates the immutable signed manifest, population GUID and original response SHA. A caller holding mutable objects could alter those bytes while its shard awaited a previous owner, after the original signature check but before actual Stage14. Revalidate the same source-key/hash tuples immediately after the wait and **before** running the existing writer. An altered permit is refused with the original coordinator diagnostic; independent sources proceed and no automatic retry or new queue is added. Negative race regression added; actual signature and rights still owned by the protected native release.
