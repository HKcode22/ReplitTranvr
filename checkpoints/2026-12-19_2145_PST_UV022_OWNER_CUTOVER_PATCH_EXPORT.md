# UV022 release packaging — reproducible owner-review complete-main patch
**Date:** Saturday 2026-12-19 Pacific. **Repo:** HKcode22/ReplitTranvr. **Sole write branch:** `phase6b/uv022-clean-restart`.
**Prior head:** `d34bbb149f2e776c8bd6682d91f2aa539fda9d3d`. Prior exact-head CI [50587360158](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587360158) passed all four offline jobs. This change needs successor exact-head CI and has not been commissioned.

## Implemented
The existing `.github/workflows/uv022-offline.yml` full-main job already builds, typechecks, tests and verifies an exact additive overlay against existing main `7c17d960b1188ae5ef48dc0cb3021007d9402016`, but discarded that verified integration tree when the runner exited.

It now creates a binary-safe Git patch of **that actual tested overlay**, plus SHA-256 checksum and exact main/source/tree pins. A separate detached checkout of the original main receives the exported patch, and `git write-tree` must equal the independently generated and tested overlay tree. A failure prevents artifact publication. The patch and manifest are uploaded as a downloadable seven-day review artifact by pinned GitHub upload-artifact v7.0.0. The action is in the existing CI job, not a production scheduler, paid GET, deployment or new provider/database.

## Operational boundary
This removes packaging friction from the owner-controlled UV021→UV022 transition; it does **not** solve the missing reviewed restricted-role-plan/catalog readback or external relay credential/target issue. Current main and the legacy lawful collector/expiry remain untouched; safe exclusive SOURCE/PRE/POST cutover, budget/STOP, rights, no-replay, backups/retention and rollback require protected validation. No future scientific observation is demanded as a prelaunch software test. No new policy, scientific scope, F/I/T identifier, paid approval or privileged database access is inferred.

## Tests and evidence
Offline locally tested the patch/reconstruction Git algorithm with a disposable Git repository. The complete-main CI job provides the authoritative actual-application regression and exactly reproduces the release artifact on the successor head. Previous CI: [50587360158](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587360158). Successor run ID, four job IDs, tree SHA and artifact ID must be read from the live run rather than guessed.

**Next:** check four successor jobs, inspect artifact reconstruction summary, use reviewed existing role plan and current protected relay/STOP/budget/retention evidence at owner commissioning, then safely switch overlapping dispatchers only after actual replacement readback.
