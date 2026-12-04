# Conditional T6 evidence reconstruction — S036 (2026-12-02)

Draft #996; predecessor e83992b279184a9fe457f348687096c3aeebb964; production base 1ac2bc800b470ff70be70fee234cf8789a2b5eba. No provider, deployment, paid authorization, frozen plan edits, migration, role, or scientific acceptance change.

## Verified predecessor evidence

- Source diagnostics run 46909362755 job 143560255520: real disposable PG16, 10 passed, 0 failed, including S035/T127 day-grain packet counts and original T127. S035 scoped ENG_CLOSED / DEPLOY_PENDING. The metadata-only job 143560256433 passed the initial diagnostic/retention test step; the final T130 step and whole exact-head workflow were still pending at observation. No production throughput claim.
- S034 durable authority index authored; historical files preserved. Navigation/adoption remains pending. Earlier positive T205, T015, and T156 evidence remains recorded; no F-family production or science closure inferred.

## S036 — one shared conditional T6 reconstruction implementation

The planning and settlement producer paths repeated the actual retained T6 audit, signed source drift comparison, preservation anchor construction, scoped Packet B read, and witnessed T24 scope construction. Replace those duplicated blocks with one private helper in the existing producer. Explicit PLANNING_BEFORE_W versus SETTLEMENT_AFTER_FROZEN_W is passed to both existing readers. Keep planning's T24 fragment requirement, planning clock guard, settlement's fresh independent POST read after witness, final scoped-group reread and exact task/fragment digest comparisons. Existing signed wire schemas, key identities, original receipt/permit matching, scope checks, retention and watermark semantics are unchanged. No caching across modes, no new API, role, queue, provider, or database writes. New synthetic-PG-wire test exercises actual producer functions with real signatures and asserts ordered read counts and rejection of planning after W. Existing real disposable PG16 role/SQL coverage remains separate. S036 CODE_COMPLETE_TEST_PENDING / DEPLOY_PENDING until exact candidate CI confirms. S008/S011 parent scopes remain PARTIAL; S012 standalone outcome remains PARTIAL.

## Remaining prospective work

- S012: pure conditional comparison already supports an unwitnessed case when the original T6 baseline equals the selected T and no witness fields exist; production witnessed policy/compiler, receipt and packet binding still require the existing historical T24 path. A distinct prospectively authorized standalone T6 association needs consistent signed receipt scope, preserved original baseline, V0087/V0115 group and settlement readback. Do not remove a historical witness check or invent a parallel endpoint. No new standalone authorization claimed.
- S024: current shared timing constants and signed queue/Stage14 admission preserve historical scope. New tolerance must be manifest-bound across runtime, database admission and actual issued clock; do not widen old signed permits or installed historical migrations.
- S009/S011/F046: historical owner installers and the V0121 successor authorization differ in scope and exact bytes; generic release/adoption still partial. Do not unify immutable historical artifacts by silently replacing them, or bypass exact-head authorization. S014 actual lawful Packet B parity remains validation pending.

All previous checkpoints retained. No new F family allocated. S035 and S036 are append-only scoped simplification entries, not new prerequisites.
