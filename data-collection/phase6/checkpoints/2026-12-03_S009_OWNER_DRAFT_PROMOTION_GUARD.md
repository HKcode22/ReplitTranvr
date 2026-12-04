# 2026-12-03 — S009/F046 owner-only draft promotion guard

Status: CODE_COMPLETE_TEST_PENDING (hosted exact-head CI and owner adoption pending). Existing S009/F046/T040 scope; no new tier IDs or scientific closure.

Evidence: at #997 head 733d4ef17b0ec07abd1f09820f1b644eb95c182c, `merge_exact` in `scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh` automatically invoked `gh pr ready` when metadata indicated a draft. This conflicts with the controlling owner-only draft promotion requirement in AGENTS.md and can initiate unintended review work. The cutover now requires explicit boolean false for `isDraft` and otherwise holds with `OWNER_DRAFT_PROMOTION_REQUIRED`. The already-merged no-op, exact-head merge/squash, check rollup and postmerge verification are preserved. This does not remove review, STOP, quiet, retention or other safety requirements.

Local isolated regression against the extracted exact function: predecessor 2 passed / 1 failed; corrected function 3 passed / 0 failed; eight state/method cases exercised with mocked GitHub commands. No real merge, promotion, network or provider calls occurred in those tests. The complete test suite and hosted checks remain pending. Existing green #997 is untouched; this isolated branch must not be adopted without fresh exact-head CI and the required owner review process. No production or paid state changes. The subsequent pin-only commit updates `.replit` to the reviewed source ancestor without changing the source-equivalence guard.

## Integrated into the existing #997 candidate — December 3

The isolated `f530e2de` correction is now integrated into the existing #997 candidate without importing the older branch state or its pin-only `072767db` follow-up. The coordinated recovery helper contains the same fail-closed boolean `isDraft == false` check, and the original T040 regression block is included once. The current candidate source pin remains `943b1dcc`, which contains the integrated executable bytes and passes the strict V6 source-equivalence verifier.

Local verification on the integrated tree passed: T040 tests 6/6 (three existing quiet-cutover cases and the three owner-promotion cases), shell syntax, V6 source-equivalence, and `git diff --check`. The candidate remains draft; exact hosted CI is pending. No promotion, merge, production update, Replit publication, migration, database write, provider request, paid action, or scientific acceptance occurred.
