# UV022 Phase 6B owner-local staging parity CI — December 19 Pacific

Branch `phase6b/uv022-clean-restart`. Parent `82b6b7f7376488d870326fca035aca76ce7113ab`. Engineering I407/T404, W207/H207, S043.

## Implementation
The already-present complete-main offline job prepares a disposable application fixture from precisely reviewed `main` base `7c17d960b1188ae5ef48dc0cb3021007d9402016`. A new step now **executes the actual owner staging command** on that exact candidate and separately created overlay tree, before running the existing complete-main application build. It checks the actual `STAGED_COMPLETE_MAIN_TREE`, `STAGED_COMPLETE_MAIN_HOSTED_TREE_MATCH_NOT_COMMISSIONED`, and `STAGED_COMPLETE_MAIN_NO_GO` receipts. A tree mismatch stops CI, rather than leaving a latent Replit handoff failure.

The worktree is disposable and cleaned. Fetch occurs only from the already-reviewed local .uv022-main fixture and creates no remote branch. No paid request, production secrets/SQL, source replay, approval, or deployment.

## Why this is release-critical
Previous CI verified ordered connection script text but never executed the owner `--stage` path against the full hosted tree. The owner would otherwise discover a staging incompatibility only after a green CI suite. This addition directly validates that the exact offline release artifact can be reconstructed by the documented path.

## Verification
Baseline [run 50573427833](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573427833) completed 4/4 passing on `82b6b7f7376488d870326fca035aca76ce7113ab`. Successor requires its own exact-head four CI jobs, including the NEW real staging step; do not assert it green until that run proves so.

## Remaining distinct boundaries
Software/CI completion is not role installation, retained-rights review, operational STOP/budget/paid GO, genuine Packet A/B source receipts or Amendment E physical milestones. Those should be checked at their own action or data-observation times, not made preconditions for compiling software. No main/pilot/production database modifications.
