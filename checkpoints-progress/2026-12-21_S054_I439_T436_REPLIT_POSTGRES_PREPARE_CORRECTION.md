# UV022 Phase 6B — S054 / I439 / T436 native PREPARE endpoint and signed calendar correction

**Date:** December 21, 2026. **Source:** `phase6b/uv022-clean-restart`. Offline engineering evidence, not protected production commissioning or a second database. This checkpoint records repairs under existing C009, F026/F033/F048 and S004/S010/S022.

## Actual blockers found in the current clean-branch executable
The protected later PREPARE enrollment adapter, `scripts/uv022-prepare-runtime.mjs`, was hardwired to PostgreSQL hostnames matching `ep-*.neon.tech` and database name `neondb`. That is inconsistent with the existing deployment's Replit-managed PostgreSQL and with the already implemented vendor-independent `server/collection/roles.mjs` restricted pool: it would **reject a valid existing Replit PostgreSQL endpoint before commissioning**. No new Neon database/project, arbitrary endpoint or generic `DATABASE_URL` is needed or permitted.

The adapter also required the original 31 signed historical plan JSON files under `data-collection/phase5/planning` in the *clean restart checkout*, although that branch intentionally does not include the old main data-collection tree; its `ctx.calendar` input had been required but not used to load the original plans. This is a branch runtime assembly incompatibility, not a scientific demand for new dates or new signed draws.

## Repair
**I439** makes exact backend-agnostic **host, port and database path** equality the trusted pair boundary, while rejecting known session-unsafe PgBouncer poolers, localhost/IP host, malformed names, fragments and inconsistent endpoints. The exact SHA256-derived endpoint still passes through the existing restricted PostgreSQL actor's independent TLS, identity, membership, role and ACL checks. The original source-review approval remains unchanged.

`loadUv022EnrollmentCalendar` now accepts either the original on-disk 31 files (unchanged existing-owner behavior) or **31 original caller-provided raw day-plan buffers** supplied by the already admitted owner. It independently validates the original 31 day SHA256s from the signed current policy, requires exact day indexing/count and original lengths, and clones the bytes so later caller mutation cannot change the validated calendar while PostgreSQL admission awaits. `runUv022CurrentLaterEnrollment` uses `ctx.calendar.dayPlans` if already supplied; otherwise it retains the native on-disk source. No redraw, invented roster or alternate policy is accepted. Actual protected owner still needs to supply these original bytes and signed policy; this patch does not fetch arbitrary internet input or authorize a new calendar.

**T436** adds Replit-like PostgreSQL hostname/db tests; prohibits cross-host, cross-database, pooler, localhost/IP, TLS downgrade, duplicate query and path drift; covers exact original calendar count/SHA and tampered buffer rejection, snapshot isolation.

## Deployment stages
- **Stage A:** corrected reusable nonpaid PREPARE adapter and offline tests, no new infrastructure.
- **Stage B (remaining):** wire existing branch-owned protected PREPARE caller and original signed day bytes into current GitHub/relay automation, require actual restricted role and STOP/right/cutoff check. Independent T−6 and POST execution adoption still required.
- **Stage C (postdeployment, NOT a deployment gate):** real SOURCE/PRE/POST evidence, independent physical labels, authentic 16-feature coverage, Packet B/Phase7 yield and due-deletion observations.

No runtime PostgreSQL connections, new roles, provider costs, production deployment, main/pilot edits, or relay mutations were performed in this engineering batch.

## Exact-head evidence (read-only verification)
Four jobs passed for I439/T436 on exact SHA `4899e6408af929b2ca4193cb335c28af16fc4dbd`: [GitHub CI #50771009091](https://github.com/HKcode22/ReplitTranvr/actions/runs/50771009091). This is **offline Node / disposable PG16 / authentic SQL fixture / complete-main integration** proof, not production Replit actor commissioning or successful prospective enrollment.
