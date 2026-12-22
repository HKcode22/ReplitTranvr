# S092: Align UV022 with original approved Phase7 restricted PRE fragment login
Date: 2026-12-22 PST. Authorized branch: phase6b/uv022-clean-restart. No original-main, pilot, relay, existing DB or paid-provider changes.

## Actual production evidence
The owner's nonpaid protected S090 GitHub run #51056442936 (job #157641390245) on prior SHA 66f7e3d097f025398aff0e4436011624cf9ee510 was globally SUCCESS. Its real log proved existing original 11-field signed-study trust and SOURCE/PRE code approvals MATCH, plus 6/6 earlier SQL sessions. But the SQL role-plan candidate itself failed with UV022_ROLE_CANDIDATE_FRAGMENT_LOGIN then UV022_ROLE_PLAN_CANDIDATE_HOLD_NO_APPROVAL_NO_PAID, and the uploader said there were no artifact files. The full independently reviewed SQL role-plan pair remains empty, no paid collection performed.

S091 isolated per-actor holds: SOURCE candidate evidence may be preserved even if independently scoped PRE fragment fails; neither gets an automatic approval.

## Source-backed root cause
Original, prior-approved main repo scripts/v39_phase7_preservation_logins_owner_v39.mjs defines Phase7 preservation actor phase7_pre_reader_prod20261120 with existing secret P6_PHASE7_PRE_READBACK_DATABASE_URL, precisely SELECT on phase7_private.pre_fragment_v39 and no DML on unrelated relations. Its real owner-commission operation used ALTER ROLE phase7_pre_reader_prod20261120 LOGIN to turn on the EXISTING restricted role, not to invent a second group/login. The original code denies inherited memberships, unexpected schema/table privileges and public grants. Original packet.mjs readRetainedCanonicalPreBatch queries phase7_private.pre_fragment_v39.

Old UV022 server/collection/roles.mjs incorrectly assumed FRAGMENT_READER login must differ from the already-approved direct role; SQL candidate separately demanded three unrelated clean.* tables the original actor cannot read. Those were adapter expectations incompatible with already approved actor semantics, not evidence that a new role/DB or broad grant is required.

## S092 targeted correction
- server/collection/roles.mjs: productionActors.FRAGMENT_READER now exact approved direct restricted existing group AND login phase7_pre_reader_prod20261120. Uses original direct-role verifyRestrictedSession path with all identity, Pg16, TLS, no membership, no-superuser, no bypass, endpoint and pool cleanup checks.
- scripts/uv022-protected-sql-plan-candidate-readonly.mjs: only phase7_private.pre_fragment_v39 in the FRAGMENT_READER allowlist and requires SELECT with zero insert/update/delete/truncate; no clean table privileges added.
- tests/uv022-protected-sql-plan-candidate-readonly.test.mjs: exact original direct-role login, negative unapproved login test, only approved SELECT and reject any DML or missing table.

This is not a new permission, owner science trust reissue, credential, grant, account, scheduler, provider, database or automatic approval. S091 per-alias HOLD handling persists. Existing signed day/query authenticity, source rights, per-query budget/STOP/one-use, PRE cutoff, POST and independent expiry safeguards remain.

## Remaining real acceptance
A final exact HEAD 4/4 CI success is required after S092. Only then owner can set the two existing UV022-only exact-SHA code approvals and dispatch ONE existing no-paid protected actor audit. Check actual original study trust and new SQL role-plan artifact, review verified function body/ACL/source rights, securely install the approved SQL plan/digest only after real review. Then check actual signed due scope and remaining budget/STOP before single existing relay repin and authentic worker run. Existing primary retention remains running. No paid GET, new credentials or reviewed plan installation has been performed.

Status: UV022 NOT DEPLOYED; stage A change requires exact final-SHA CI; pending new protected role catalog proof. 
