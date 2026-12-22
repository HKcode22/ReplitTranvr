# S072 — protected role-hold session verdict correction (2026-12-21 Pacific)

Sole authorized development branch: `phase6b/uv022-clean-restart`. No changes to main, pilot, external relay, credentials, database, paid traffic or provider. Starting inspected HEAD: `100ab9160de8bc830f77f8c817c7e94c65c1c04d`; initial CI #50956601976 was 3/4 green, authentic PG16 still executing when inspected. This prior run does not certify S072.

## Actual code changes
- `server/collection/protected-runtime.mjs`: a requested protected role can be unavailable while an independent configured lane cleanly terminates. The previous outer wrapper passed through `RUNTIME_SESSION_STOPPED`, incorrectly implying that every requested role was admitted. New `protectedRoleBoundSessionStatus` maps only that exact clean status to `RUNTIME_SESSION_STOPPED_WITH_CONFIGURATION_HOLD` when the established `configurationHoldBlocks` classifies a blocking refused role. It also preserves the existing zero-active-lanes hold mapping and keeps STOP, retention incidents and reconciliation statuses unchanged.
- `tests/uv022-role-bound-clean-status.test.mjs`: Node regressions cover blocking refusal, clean independent success, zero-active-lane hold and preservation of error/abort states.

This is a reporting/correctness change, not paid POST admission, independent settlement completion, a new scheduler, or production commissioning. Optional POST/scientific peers still do not veto a separate successful SOURCE/PRE/retention lane; their own readiness remains `CONFIGURATION_HELD`.

## Evidence / next stage
The code commits are `5dd7c38c7dc28486089c26c2b08918df92f07bc8` and `c20db51a543614e7eb7439fbb35211e553221470`. New exact-head four-job offline CI must execute after this checkpoint, and success must be verified on its final SHA; no result assumed. Stage A paid protected POST/settlement and Stage B relay PR #47 operator cutover remain open as in S071. Never claim Stage C scientific acceptance from CI.
