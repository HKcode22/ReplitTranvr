# December 18 Pacific — Native independently scheduled T−24 original-aware Stage14/witness

**Actual code:** Native prior-main `scripts/v39_phase6_private_current_t24_worker_v39.mjs`, separate from T6/T90, already has signed actual due calendar, V0092 enrollment, Stage14 first-native-T PRE, distinct V0081 witness and custody owner. Up to four concurrently selected packet tasks may share one signed FIDS original. Original Stage14 disposable 31-member high-contention experiment on the same synthetic source produced 6/31 verified, 25 confirmed 40001; one-at-a-time same-source experiment achieved 31/31 under disposable PG16. That is not actual operational approval.

**Change:** `--connect-native-t24-source-waves` stages the original T24 worker into complete-main, guarded by original blob SHA, using the existing source-aware in-process `createOriginalWaveCoordinator`. Source identity is authenticated signed `manifestSha256 + expectedSourcePopulationQueryId + expectedSourceResponseSha256`; divergent response SHA is rejected. The guard begins after verified real DB-clock lookahead and fresh signed private registry reread and before existing T24 Stage14/witness mutation. It therefore holds no reader DB session or clock-wait time; other originals can proceed concurrently. T24's review, STOP, active code pin, signed cutoff, separate witness login, ambiguous write state and Packet A/B preservation all stay intact. No changed original Stage14 SQL, no second scheduler, queue, credentials or paid provider GET.

**Tests:** Original `tests/phase6_private_current_t24_worker_v39.test.mjs` gains four-lane source overlap and contradictory SHA cases, and is run under existing application lock in complete-main CI. All native original test cases retained. No live T24 admission is asserted.

**Remaining:** Cross-*GitHub-run* mutual exclusion still depends on original V0087 claims and the protected scheduler, not this in-process barrier. Native T6/T90 and T24 cannot be made scientifically dependent; protected commissioning, actual rights, temporal as-of evidence, real feature parity and actual physical gate-out remain open. [Full 26-workstream audit](2026-12-18_PHASE6B_EXECUTION_BOARD.md). Exact-head CI pending.

### CI repair — test parser, not native runtime

Original exact-head [run 50454446444](https://github.com/HKcode22/ReplitTranvr/actions/runs/50454446444), complete-main job 155679764283, failed at the newly appended test due to JavaScript template-string regex escaping; the original main overlay and build had already passed. Replaced only the source-connection assertion with literal `String.includes`, not a test skip or relaxed predicate. Next exact-head CI pending.

## C+D T24 original-source fairness correction

The original four-worker T24 owner can allocate all four slots to same-source work that is serialized correctly but cannot progress concurrently. Deterministically interleave **already admitted signed** packets across source identities, preserving the source-local chronological sequence and every packet/cutoff. This lets the original runner start a disjoint physical original without waiting for a second same-source packet, with no new scheduler or provider request. New clean and native original-main regression tests cover the four same-source packets preceding source-B. This is an in-process yield improvement; cross-GitHub fencing and real approved live sampling remain independently open.

### Amendment E timing guard in native source fairness

Original private T24 registry sorts immutable signed packets by earliest cutoff. The initial source interleave risked advancing a later-cutoff packet ahead of earlier deadlines. Correct to interleave **only at exactly equal cutoff milliseconds**, require nondecreasing original input and safe integer cutoff before dispatch. This deliberately limits source fairness to protect the scientific/causal timing contract. No new clock, extended cutoff, rewritten packet or V0092 permission. Tests cover noninversion and malformed input. Cross-GitHub coordination still open.

### Native T24 existing-PG cross-GitHub source lock candidate

Connect the same source-original fence to the native independently scheduled T24 **inside** the already existing in-process original-wave owner, after the authenticated fresh private registry and external DB-clock wait and before the V0092 queue claim, using the existing `pre.connect()` Stage28 dedicated role. Hold the PG advisory source lock across original Stage14, distinct V0081 witness and verified private custody; destroy session afterward. No extra role/login/DB/worker/scheduler. Busy/STOP is `SKIPPED` without a claimed task or payment. A confirmed task-local unknown remains unknown and is never retried by the fence. Native T6/T90 are **not** made dependent on T24 and still require separate cross-run integration; original-main adoption and real cutoff/capacity acceptance remain ENG_OPEN. Hosted CI pending.

## Cross-process source-fence preclaim denominator evidence

A positive PostgreSQL advisory source collision from another GitHub process means the T24 packet was due/selected but `V0092` and Stage14 were **never attempted**. Record this explicitly as `sourceOriginalBusyBeforeClaim` alongside (not replacing) the existing `selected/attempted/skipped/verified/held` denominators; it is neither a NO_DUE flight nor an unknown COMMIT nor scientific success. No extra SQL, clock or scheduler. Original-main Node unit test checks positive busy counts, zero verified, zero unknown and that the native wrapper maps the actual source-fence busy status. Cross-run same-source yield and bounded resumed due processing still require real commissioning.

## Amendment E/S024 busy-source visibility repair

Original T24 staging counted preclaim source lock BUSY but returned complete and process exit zero. A selected original T24 with no queue claim and no Stage14 write is not scientific success. Return scoped `HOLD_CURRENT_PRIVATE_T24_SOURCE_BUSY_NO_WRITE` and nonzero exit while retaining unaffected independently verified peer counts and no false unknown COMMIT. Native regression asserts true partial result and unknown differentiated. No blanket SOURCE STOP, automatic retry or changed UTC cutoff.
