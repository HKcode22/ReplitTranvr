# 2026-12-03 — S009/F046 coordinated draft-promotion guard

## Finding and change

Exact source inspection found that `scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh` called `gh pr ready` automatically when the reviewed target was still a draft. That side effect could begin review activity before the owner checked repository review settings and chose to promote the PR. `merge_exact` now holds with `OWNER_DRAFT_PROMOTION_REQUIRED` unless GitHub reports the exact pull request as already non-draft. Existing exact-head check, mergeability, merge method, and post-merge verification remain unchanged. No new workflow, runtime component, gate, permission, or scientific requirement was added.

## Candidate verification

The focused hermetic T040 regression passes 3/3: ambiguous or draft states hold before any GitHub mutation, explicitly promoted states use only the exact merge/squash path, and an already-merged PR is a no-mutation success. `bash -n` and `git diff --check` pass. The encompassing local test file also reports two unrelated platform-specific failures in existing T110/T138 fixtures because this macOS host does not support GNU `date -d`; the Ubuntu-hosted workflow is the authoritative check for those fixtures.

The code change is prepared for the existing draft #997 recovery branch. Exact `.replit` source pin update and hosted exact-head CI are pending. No PR promotion or merge, production change, Replit publication, migration, database write, provider call, paid action, or scientific acceptance occurred.
