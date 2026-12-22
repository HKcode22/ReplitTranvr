# UV022 Phase 6B S057 / I443 / T440 — eliminate hardcoded Neon database from real SQL actor admission

**Date:** December 21, 2026 Pacific. **Authorized worktree:** `phase6b/uv022-clean-restart` only. **Stage:** A — real source-level release repair; not a production actor commissioning receipt or a paid GO.

## Concrete defect
The existing `server/collection/roles.mjs` restricted PostgreSQL pool already pins the currently reviewed **exact host+database endpoint**, TLS certificate, login identity, scoped PostgreSQL role membership, catalog and function body ACL. But seven downstream SQL actor checks continued to insist that `current_database() === "neondb"`, even for a correctly reviewed existing **Replit-managed PostgreSQL database with another name**. This creates a real false operational HOLD at first live SOURCE, signed day/PREPARE, PRE, retention, and Packet B actor query after an otherwise successful protected role checkout. It also contradicts the S054 PREPARE URL correction. No new database or Neon endpoint is needed.

## Engineering
**I443** adds one small shared `restrictedSessionDatabaseMatches(client,observed)` predicate in the **existing** role module. It compares SQL `current_database()` against `client.connectionParameters.database`, the exact database already reviewed and checked by the protected pool. The predicate requires a query-capable client and a valid bounded SQL database name; an unbound synthetic unit-test client may match only the original `neondb` fixture, preserving previous test fixtures without allowing arbitrary unreviewed production databases. A mismatched database, missing client/SQL interface or malformed database name remains a hard refusal; actual protected callers still perform all the *separate* PostgreSQL 16/TLS/login/session role/ACL/STOP checks.

Replaced the obsolete vendor-only DB name comparison (and **nothing else**) at these protected actor call sites:
- `server/collection/production.mjs` — SOURCE/POST reservations, independent retention status/deletion, and PREPARE SQL actor.
- `server/collection/signed-day.mjs` — immutable signed original index/packet reader and restricted publisher.
- `server/collection/pre-queue.mjs` — actual independently admitted T−6/T−90/T24 PRE queue worker transaction.
- `server/collection/packet.mjs` — retained Packet B fragment and bundle actor SQL custody checks.

Existing `server/collection/roles.mjs` refuses unauthorized endpoints, transaction-mode poolers, weak TLS, cross-role session access, other DBs and unreviewed code; **none** of those safeguards were relaxed. This removes a repeated false gate, not an independent signed authorization.

## Verification / acceptance
**T440** extends `tests/role-endpoint.test.mjs` with Replit-style `travnr_live` accepted only for its **own bound session**, alternative/invalid database denied, null client denied, old synthetic legacy fixture admitted only as `neondb`, and static assurance that four production modules no longer compare `.db` against the hardcoded vendor name.

Stage A exact-head four-job verification remains mandatory. Stage B actual production actor/TLS/ACL readback and branch SOURCE/PREPARE/T6/POST+relay commissioning is still necessary, but **authentic feature values, physical labels, prospective Packet B yield, Phase7 release and future retention due-deletion** are Stage C after lawful deployment, never prerequisites for a safe technical launch. Do not claim green CI as live SQL verification.

No production database connections, new roles, migrations, paid requests, job dispatches, relay edits, scheduler, provider, main or pilot mutation.
