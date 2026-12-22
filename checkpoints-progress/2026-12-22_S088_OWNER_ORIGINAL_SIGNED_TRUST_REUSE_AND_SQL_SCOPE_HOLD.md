# UV022 S088 — owner override of *extra current-release scientific approval*; retain original signature and SQL protections

Date: 2026-12-22 Pacific. Branch `phase6b/uv022-clean-restart` only. The user directly ordered removing the UV022-specific scientific trust reapproval, while wanting deployment-ready operational SOURCE/PRE and no repeated empty preflight summaries.

## Implemented source changes (no bypass of original scientific authenticity)

1. The *branch* protected workflow now consumes the EXISTING unchanged originally approved `secrets.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64` from existing GitHub Actions secret custody in all ten previously new-UV022 trust projections; none of the original-main secrets are edited, exported or read back.
2. `readBranchPinnedSignedSourceTrust` no longer insists that the original trust's historical `reviewedCodeSha` equal a newer UV022 documentation/code SHA; the original reviewed code SHA must still be an actual 40-hex SHA. The original independentStudyTrustPinsApproved true, private reader identity, 11 exact fields, original manifest/calendar/release/rights pins, and both real Ed25519 reviewer public-key/fingerprint matches remain mandatory.
3. Existing protected SOURCE/PRE executable code SHA approvals are STILL tied to the current branch commit, and SOURCE/PRE day-signature verification, real due physical request, rights, budget, STOP, one-use reservation, no uncertain replay, custody and retention remain unchanged. User accepting the old signature trust is not a right to forge new signed day/query data or claim scientific yield.
4. Tests changed to assert acceptance of original reviewed SHA while preserving validation of authentic keys/rights and exact branch code approval. CI must run 4 jobs on exact final SHA; prior `cd2f5f85d4c0f2c08936c7c65b7cbce4314af62e` code approval is historical and MUST be renewed after new commit is green.
5. SQL role-plan remains a separate genuine requirement: S087 protected [run 51035528951](https://github.com/HKcode22/ReplitTranvr/actions/runs/51035528951) showed both `UV022_PROTECTED_ROLE_PLAN_BASE64` and `UV022_PROTECTED_ROLE_PLAN_SHA256` EMPTY. Owner local `/tmp/uv022_s087_sql_review.json` contains 31 function hash/EXECUTE observations for each of 3 actor groups, not a complete approved SOURCE/T−6 SQL contract. Runtime requires exact identity+login+endpoint, function owner/security definer/body SHA/PUBLIC and table/column ACL, role alias and SOURCE bounded rights limits. The read-only report did **not** write any database or call provider.
6. The original-main private trust lives in protected GitHub Actions; `gh secret list` or `gh api .../actions/secrets/NAME` cannot reveal its value. Replit Shell CAN read Replit environment secrets separately present in that Shell, e.g. `DATABASE_URL`; those are distinct secret stores.
7. UV022 has not yet been activated, paid collection or verified prospective data. The relay branch pin was stale in last inspected ROLLING_ROOT; original-main primary retention must continue. Do not use stale historical S066 `uv022-owner-release-cutover.sh --apply` to overwrite other owner main/relay controls.

## Next concrete acceptance

- Pass four exact-head CI jobs after this new code; adjust any regressions caused by owner-scoped trust rebind, not unrelated signed policies.
- Owner updates only `UV022_APPROVED_SOURCE_CODE_SHA` (repository) and `UV022_APPROVED_PRE_CODE_SHA` (protected environment) to the final tested SHA and uses the existing nonpaid protected audit for actual current-pin MATCH.
- A reviewed SOURCE/PRE restricted-role contract must be privately provided and installed in existing environment (`UV022_PROTECTED_ROLE_PLAN_BASE64` and SHA256). Do not invent plan bytes from old raw hash report; actual SQL catalog + exact credentials/endpoint/SOURCE rights must be inspected.
- Then actual signed still-due selection, current rights/budget/STOP/no-replay and independent per-actor admission; finally one controlled original existing relay repin and authentic child outcome readback. No external scheduler/database/provider.

No secret bytes, production write, original main change, paid call or UV023 branch created by this work.
