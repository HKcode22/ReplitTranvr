# S176 — G14 detached PRE attestation: fail-closed scheduling seam (2026-12-24 PST)

## Why
Branch release audit (`scripts/uv022-branch-release-audit.mjs`, run on 6da4d354) reported
`preAttestationDedicatedJob:false`. The attestation runtime exists (`server/collection/protected-runtime.mjs`
ISSUE/PUBLISH_DETACHED_PRE_ATTESTATION, `server/collection/runtime.mjs` PRE_ATTEST lane), but no
branch workflow job dispatches it. This is the concrete "scheduling integration missing" gap in G14.

## What changed (this commit)
- `scripts/uv022-branch-pre-attest-runtime.mjs` (new): fail-closed host gate for the exact job
  `protected-branch-detached-pre-attestation`, confirm `UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER`,
  exact manual workflow ref, exact branch, exact SHA, no DB/key/token visible. Reports PRESENCE of authority
  names only. Always returns `UV022_ADMISSION_HOLD_PRE_ATTEST_NOT_WIRED`, exit 2. No sweep, no provider,
  no database connection, no signature, no publication.
- `.github/workflows/phase6-private-transport-two-login-readonly-manual.yml`: new dedicated job
  `protected-branch-detached-pre-attestation`, environment `phase6-protected-runtime`, `workflow_dispatch` only,
  no schedule. Maps presence flags (`secrets.X != '' && '1' || '0'`), never values, DB URLs or private keys.
- `tests/uv022-branch-pre-attest-runtime.test.mjs` (new, 5 tests): host identity matrix, presence names
  only, hold with zero provider/DB/write effects, non-zero CLI exit, static workflow fail-closed contract.

## Verification (local, Node v26.8.1, scratch worktree)
- New test file: 5/5 pass.
- Related: manual-registered-workflow 2/2, branch-workflow-identity 2/2, automation-wiring-audit 8/8,
  branch-relay-wake 15/15, branch-release-audit 1/1, `uv022-verify-governance.mjs` PASS (pinned root 132).
- Full offline suite: 1272 pass / 8 fail / 10 skip. The 8 failures reproduce identically on untouched
  6da4d354 (`uv022-primary-durable-intent` 7, `uv022-replit-owner-review` 1 `mktemp` collision). They are
  scratch-path permission and fixture collisions, not regressions. Hosted CI is the authoritative run.

## Not done (remaining G14 / G15 / G10 / G11 / G16 / G17 work)
1. Wire the actual sweep into this job: build `preAttestation` inputs (trust, archiveTrust, scope, calendar,
   prospectiveTiming, archive, sourceReadTrust, policy, associationTrust, preSigningKey) and call
   `runRoleBoundOneWake`, then the separate-process PUBLISH step. Needs PG16 evidence (`production-contract-pg16`).
2. Add `PRE_ATTEST` to the relay wake coordinator (`scripts/uv022-branch-relay-wake.mjs`) behind an explicit
   default-off flag, only after step 1 is green.
3. Authority packages (POST route, settlement scope, association/settlement policy digests) are still absent
   on the repo; the presence flags will report them missing until independently reviewed values are installed.
4. T24 witness job, enrichment (weather/ADS-B) and training entrypoints remain absent per the branch release audit.

## Deployment note
This commit moves branch HEAD. The live relay pins `TRAVNR_UV022_APPROVED_BRANCH_SHA=6da4d354`.
After the new CI is 4/4 green, the owner must move the relay pin and rebind the protected code pins
(see owner commands in the S176 checkpoint and the owner runbook).
