# UV022 — Replit workspace database is not production role admission
**2026-12-20 Pacific. Exact branch predecessor** `aebd028fc385f32654930b14123f427328d13f2b`.

## New source verification
Replit's current official database documentation distinguishes `DATABASE_URL` in the Project Editor/Shell (development) from the separately published deployment's production `DATABASE_URL`. Helium development database commonly does not use SSL because it is locally isolated; the PostgreSQL backend `pg_stat_ssl.ssl=false` is not, by itself, evidence of an unsafe published production connection. See [Replit official development/production database docs](https://docs.replit.com/features/data-and-storage/development-and-production).

Owner actually ran our original `--inspect` using `"$DATABASE_URL"` in Replit workspace, observed PostgreSQL 16 and 22 named roles, but backend SSL false. Correct interpretation: **workspace catalog evidence**, not protected production admission, even if all expected roles exist.

## Fix
The owner-only catalog probe now defaults to `UV022_OWNER_CATALOG_SCOPE=DEVELOPMENT`, preserves the original workspace URL and reports `UV022_WORKSPACE_ROLE_CATALOG_NOT_PRODUCTION_PROOF` with both client/server-side TLS observations. It additionally reads expected existing login-to-group membership `SET/INHERIT/ADMIN` options. No provider/DB writes/grants/role setup.

Only an explicitly selected `UV022_OWNER_CATALOG_SCOPE=PRODUCTION` uses a separately provided owner-authorized **production** URL, with force-verified certificate and host TLS without the node-postgres `sslmode`-override bug, returning NO-GO on TLS ambiguity. Even success does not certify exact production identity or substitute for original restricted actor plan, actual session login, SQL body pins, server privileges and independent SOURCE/T6/retention admission.

The main UV022 `roles.mjs` session checker already has strict PG16, TLS, non-admin role, specific SET authority, function/table pin requirements. This scoped read-only inventory does not waive any of them.

## Remaining work
The owner already successfully updated both exact cron-job.org destination auth credentials 8890475/8890476 with independent authenticated readback (not just GitHub env secret); next independent relay run proof remains pending. Do not rotate again without new evidence. Cron lease ends Dec 30, separate from PAT March 2027. Existing legacy paid children disabled manually, primary retention active.

The full-main additive overlay and four-job exact-head CI must be rechecked for this current code SHA. No production main/pilot mutation, paid query, dispatch or deployment occurred.
