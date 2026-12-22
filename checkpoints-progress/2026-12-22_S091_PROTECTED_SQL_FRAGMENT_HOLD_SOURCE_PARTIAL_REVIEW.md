# UV022 S091 — Genuine protected SQL reviewer blocker isolated to fragment identity

**Date:** December 22, 2026. Authoritative engineering branch `phase6b/uv022-clean-restart`. This checkpoint records actual production diagnostic evidence, not scientific acceptance or paid authorization.

## Verified production readback that motivated this work

- Owner completed the exact S090 protected nonpaid GitHub Actions [run #51056442936](https://github.com/HKcode22/ReplitTranvr/actions/runs/51056442936), [job #157641390245](https://github.com/HKcode22/ReplitTranvr/actions/runs/51056442936/job/157641390245), **SUCCESS** on SHA `66f7e3d097f025398aff0e4436011624cf9ee510`.
- The **real** protected job said `UV022_ORIGINAL_SIGNED_STUDY_PINS_VERIFIED_NO_NEW_RELEASE_REAPPROVAL`, confirming original study-scoped public signer fingerprints, 11-field trust, historical manifest/release/rights and current original policy approval are accepted. Current SOURCE/PRE code approval SHA predicates `MATCH`. The original signed object has not been read into chat or rewritten.
- The existing restricted role-plan secrets `UV022_PROTECTED_ROLE_PLAN_BASE64` and `UV022_PROTECTED_ROLE_PLAN_SHA256` were empty. Actual candidate emitted **`UV022_ROLE_CANDIDATE_FRAGMENT_LOGIN`** and `UV022_ROLE_PLAN_CANDIDATE_HOLD_NO_APPROVAL_NO_PAID`. The upload-artifact step said *No files found*, and run artifact query confirmed `artifacts=[]`. Hence old S090 test/engineering CI PASSED but full protected SQL candidate DID NOT.
- The distinct FRAGMENT actor is `productionActors.FRAGMENT_READER`, whose untrusted direct group role login is rejected by `server/collection/roles.mjs`. The existing upstream `P6_PHASE7_PRE_READBACK_DATABASE_URL` is a real separate protected secret, but current credential shape did not pass original required login contract. A production code change to admit an unreviewed group/URL is **not** an acceptable workaround.
- Original scientific scope, signed calendars, rights, source/POST reservation, existing Replit PG16, all original-main retention and pilot remain untouched. No paid query, database mutation, replay, credentials or new infrastructure.

## S091 repair

`scripts/uv022-protected-sql-plan-candidate-readonly.mjs` now catches each independently observed actor failure into a **sanitized per-alias HOLD** while retaining authentic observed SOURCE actor function body hashes, privilege bits, real login/endpoints and expected room for reviewer decision. It never constructs a configured SQL alias from a failed actor. An artifact file is emitted even for an otherwise valid partial SOURCE candidate. `classifyReviewLanes` returns SOURCE true **only** if SOURCE_WRITE, DAY_READER, HTTP_RECEIPT_READER all passed and actual original rights horizon remains future; PRE true **only** if DAY_READER, PRE_WRITER, SOURCE_READ, FRAGMENT_READER passed. Neither is automatically approved or installed. The real PostgreSQL restricted role contract is not relaxed. New S091 regression tests cover both lanes independently and reject missing SOURCE/reader.

The existing protected audit's JSON artifact is candidate evidence only. It must be reviewed for exact function ownership/body hashes, PUBLIC execute denial, table and column privileges, restricted login, server endpoint and source limits; no `CREATE ROLE`, `GRANT`, placeholder secret or original science copy. The two role-plan secrets remain a necessary actual configured contract for paid SOURCE and PRE; scoped PRE may be held separately if fragment authority fails.

## Exact next actions

1. Check final S091 exact release HEAD and the next four-job `UV022 offline regression` on this SHA. No code approval inherited from S090.
2. After 4/4 CI green, owner runs ONE guarded Replit Shell block to renew only `UV022_APPROVED_SOURCE_CODE_SHA` and `UV022_APPROVED_PRE_CODE_SHA` and dispatch existing `UV022_AUDIT_EXISTING_ACTORS_NO_PAID`. This job is NO PROVIDER, NO DB WRITE. Do not ask owner for old secret values.
3. Agent opens new protected job and downloads latest uploaded review candidate + evidence, classifies SOURCE and PRE independently and reasons about missing functions and actual PUBLIC/table permissions. Do not infer a role-plan approval from success badge.
4. Securely install reviewer-accepted plan plus its exact SHA256 in protected GitHub Actions environment after actual review. Reinvoke scoped catalog review when real configuration changed. Then independently prove a still-due **original** signed physical request, actual current provider rights/remaining quota/STOP/no-replay and expiry.
5. Only with genuinely admitted selected operator update existing relay's `TRAVNR_UV022_APPROVED_BRANCH_SHA` once to exact tested clean HEAD, preserving original-main primary retention. Inspect routed UV022 worker and first authentic original receipt/NO_DUE outcome. The old S066 cutover shell script is stale and should not be run unmodified.

**Current result:** Actual scientific signed trust PASS; Source/PRE exact old S090 pins PASS as historical only; restricted FRAGMENT identity HOLD, real new candidate artifact not yet collected, protected role-plan NOT INSTALLED; no paid collection/deployment. No UV023 authorized as shortcut.
