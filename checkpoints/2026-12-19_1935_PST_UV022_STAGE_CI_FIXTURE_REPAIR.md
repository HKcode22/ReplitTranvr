# UV022 I407/T404 c02: repair development-only workflow fixture test — December 19 Pacific

Parent `ddfe58a390c2416bbd3b81a501050a45a8c81b41`, branch `phase6b/uv022-clean-restart`.

## Evidence
[CI 50573871557](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573871557), complete-main job 156051726604:
- The real `--stage` owner script and exact hosted overlay tree comparison **PASSED**.
- Hosted overlay Git tree was `f3c4851e2c01b0e251c9a6bafded2c6c6a2da8fa`.
- Complete-main application typecheck and build **PASSED**.
- The copied-main Node fixture then failed with ENOENT because the newly added development workflow inspection test unconditionally accessed `.github/workflows/uv022-offline.yml`, excluded by design from the additive main overlay.

## Scoped repair
The development-only workflow inspection test now uses the same `skip:!existsSync(workflow)` guard as the existing same-file staging-order test. The real staging proof in the clean-branch CI workflow is **not** skipped, bypassed or weakened; it still performs Git tree comparison before application build. No production, paid request, role, rights, STOP, retention or application behavior change.

A new exact-head four-job CI pass is required before claiming this repaired successor is verified.
