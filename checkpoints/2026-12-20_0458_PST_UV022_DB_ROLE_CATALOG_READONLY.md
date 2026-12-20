# UV022 — independently inspect existing PostgreSQL role existence without fabricating approval
**Date:** 2026-12-20 Pacific. **Previous clean head:** `5be6b94a1199e4faa754ae5ced0059be5f05960c`. This is a new exact-head offline candidate until successor CI completes.

## Incident evidence and scope
Owner Replit Shell at prior SHA `571995be58ea49f10e0e5ef21d6176446fb5d5ca` reported `EXISTING_REVIEWED_ROLE_PLAN_NOT_CONFIGURED` and inherited application/source/provider secrets. That is a missing **reviewed plan** configuration, not evidence that existing PostgreSQL role groups/logins do not exist. Do not infer a failed SQL catalog from it or create broad grants.

## Engineering
Added `scripts/uv022-readonly-role-catalog.mjs --inspect` for a narrowly scoped owner-authorized PostgreSQL 16 catalog **existence** census, using the exact existing group/login names exported by the same `productionActors` code as the protected runtime. It uses only a named owner-supplied `UV022_OWNER_READONLY_CATALOG_URL` (never automatically steals generic `DATABASE_URL`), requires explicit disarmed flags, TLS, a PG read-only transaction and two allowlisted SELECT statements, bounded timeouts, explicit rollback, and endpoint closure. Sanitized output contains only code-owned actor names, found/missing status and whether installed groups show elevated attributes; never username/password/DSN, role plan bytes, provider/source content or arbitrary DB errors. It does not claim role membership, precise endpoint pin, function/table grants, signed rights, source/retention admission or full PostgreSQL configuration commissioning. Test suite covers these nonclaims and read-only failure paths.

## Owner action (only if useful to distinguish missing plan vs missing SQL)
In a current checkout with real Replit environment:
```bash
ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 UV022_OWNER_READONLY_CATALOG_URL="$DATABASE_URL" node scripts/uv022-readonly-role-catalog.mjs --inspect
```
This intentionally reads current PostgreSQL catalog under the app URL; results reflect **only that particular database server**. If the protected source/private role logins exist on another server, use a separately authorized owner catalog URL to that exact server, not an inference of missing roles. Keep original owner app/source URLs private. Next, obtain the existing reviewed exact-code protected role plan and use the scoped `--verify-configured-catalog-scope`; this existence inventory cannot substitute for actual restricted session proof.

## Existing production
The two legacy paid child workflows are confirmed `disabled_manually`. Primary retention remains active. Relay real clock audit #50627697572 independently found repeated `CRON_HTTP_FAILURE` 401 on BOTH managed Cron destinations; relay target environment token rotation does not replace the per-Cron-job relay Authorization. Proposed independent relay owner-only safe credential rotation [PR #45](https://github.com/HKcode22/TravnrClockRelay/pull/45) and target-ref diagnosis [PR #44](https://github.com/HKcode22/TravnrClockRelay/pull/44). Neither PR is merged into relay main; no paid authorization/production deployment is claimed.

## Acceptance
A: new read-only code and tests require exact-head hosted CI. B: actual owner catalog/role pin and lawful startup are still pending. C: authentic SOURCE/PRE/POST and 16-feature/physical-label/yield/expiry observations cannot be fabricated ahead of prospective operations. No new PostgreSQL role, scheduler, provider or database was created.
