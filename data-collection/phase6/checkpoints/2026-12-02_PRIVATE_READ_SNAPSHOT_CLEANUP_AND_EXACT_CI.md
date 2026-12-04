# S037 — shared active private-read cleanup (2026-12-02)

Draft #996; predecessor f2cad634390226123efba52afde1d7dbc60b844b; base 1ac2bc800b470ff70be70fee234cf8789a2b5eba. No live database, provider, migration, role, paid authorization, scientific policy or main mutation.

## Actual CI reconciliation

- e83992b279184a9fe457f348687096c3aeebb964: **45/45 workflows succeeded**. Source diagnostics 46909362755 both jobs succeeded; T130 final test step succeeded and S035/T127 real PG16 passed 10/10. F025 exact fixture recurrence scoped ENG_CLOSED; S035 scoped ENG_CLOSED / DEPLOY_PENDING. S004/T205, F023/T015, F034/T156 and previous S033 closures remain as recorded, with production evidence separate.
- S036 predecessor f2cad634390226123efba52afde1d7dbc60b844b at this check: {"success":45} of 45 workflows. No observed failed workflow. Do not infer a whole-candidate pass from incomplete CI. S036 scoped CODE_COMPLETE_TEST_PENDING until verified exact-head evidence.

## New S037: active V0097/V0098 private-read session lifecycle

Evidence: readP6StoredPrivateReviewOnce, readP6DayEpochIndexCurrentPriorOnce and hydrateP6DayEpochFullRegistriesReadOnly independently duplicated BEGIN/timeout/ROLLBACK handling; BEGIN acknowledgement failure skipped rollback, and error-path rollback failures were swallowed. In readP6CurrentLaterQueueRosters, CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED is deliberately recoverable and the same client continues to another day. Swallowing rollback failure before returning that exact error can therefore treat uncertain session state as ordinary missingness. This is an identified code path, not proof that a live occurrence happened.

Implementation: one internal shared helper inside existing day-epoch reader module; fixed existing timeout pairs in one SET LOCAL query; each independent read retains its own snapshot, role/ACL/signature/source/expiry checks. A lost BEGIN acknowledgement attempts cleanup once. A failed rollback acknowledgement is an explicit non-recoverable HOLD; mark that caller-owned client object unusable for this shared reader and refuse later reads on it without SQL. No false successful receipt or missing-day continuation. Actual caller-owned direct client is closed by existing top-level finally; no new pool/connection or credential. Ordinary missing-day isolation remains unchanged after acknowledged cleanup. Publisher/write transaction logic and historical global V0096 modules are intentionally untouched. Real disposable restricted PG16 test injects lost BEGIN and ROLLBACK acknowledgements; active roster unit regression proves no second day read and no reuse. S037 CODE_COMPLETE_TEST_PENDING / DEPLOY_PENDING; S008/S011 parent partial. No new F family or reopening of previously closed F048 scope.

## Remaining work

S009/F046 generic prospective coordinated release is still partial: three historical/authority-version-specific Day8 catalog copies are not safe to replace silently. S012 standalone T6 POST signed association and S024 prospective manifest timing remain partial; no historical witness or signed clock modification. S014 actual lawful Packet B preservation validation requires restricted production readback, not synthetic fixtures. S034 durable authority index complete, adoption pending. Preserve prior checkpoints. S035/S036/S037 are simplification scopes, not new prerequisites.
