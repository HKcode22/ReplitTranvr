# 2026-12-20 Pacific — I427/T424: protected live primary-retention inventory readback, NO PAID GO

## Why this repair matters

Real historical UV020 SOURCE jobs [#50269890762](https://github.com/HKcode22/ReplitTranvr/actions/runs/50269890762) and [#50268289305](https://github.com/HKcode22/ReplitTranvr/actions/runs/50268289305) were correctly held at reservation with `SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID`; deleting this guard would be unsafe. Real retention job [#50702197562](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702197562) deleted overdue private records after deadline, a partial success with an independent timeliness failure. The owner wants UV022 prepared for paid collection as soon as lawfully feasible. A green role *catalog* is not a live due/STOP inventory.

## Implemented engineering

- New `scripts/uv022-primary-retention-inventory.mjs` operates on **exact clean branch** `phase6b/uv022-clean-restart` and the **already registered** default workflow identity `phase6-autonomous-gh-controller-heartbeat-no-provider.yml`, with exact confirm `UV022_PRIMARY_RETENTION_INVENTORY_NO_PAID`, single first-attempt workflow dispatch, checked Git head and no inherited paid/provider/general database credentials.
- Existing independently reviewed and SHA-pinned UV022 role-plan bytes are required. Only existing `PRIMARY_READER` alias to **`P5_RETENTION_READER_DATABASE_URL`** may open; `PRIMARY_WRITER`/provider/POST/source write URLs are never passed or requested. Reuse the existing `createProtectedRuntimePorts` SQL catalog and TLS verification. Then call the **existing production** `readProductionRetentionStatus({lane:"primary"})`, which itself authenticates the actual PostgreSQL reader session and executes `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`, bounded timeouts, pre-existing installed status function and `ROLLBACK`.
- Project only aggregate due, hard-overdue, foreign-hard-due, invalid and STOP counts plus the database observation UTC timestamp, with strict own-property primitives, internal consistency, freshness and no extra keys or getters. **No original IDs, payloads, SQL bodies, provider tokens, credentials or raw errors are logged.** Unknown/malformed/stale/unauthorized state exits 2, not a false green.
- Interpret `PRIMARY_RETENTION_DUE_WORK_OBSERVED_NO_GO` differently from `PRIMARY_RETENTION_HARD_OVERDUE_NO_GO`. Ordinary eligible due work is not automatically a historic violation; existing scheduled source-specific expiry must clear it before its true deadline. `PRIMARY_RETENTION_FRESH_EMPTY_OBSERVED_NOT_PAID_GO` means *only* a currently empty primary inventory, not paid SOURCE eligibility or expiry backup/PITR proof. No extra gate on unrelated T6/PRE/POST research.
- Add a **fourth, manually dispatched, mutually exclusive** job to the existing *branch* read-only workflow path; its credentials exist only in the final actual-readback step. No new scheduler/cron/relay, provider, transport, database, migration, writer, paid child, retention sweep or GitHub main changes. Existing catalog jobs remain unchanged.
- T424: negative host branch/event/attempt/secret drift, receipt getters/extra fields/expired clock/broken counts, provider/database writes, STOP, future clock, unauthenticated CLI; positive authentic-looking clear, due and hard-due separation. The bridge test asserts reader-only GitHub secrets and no scheduling/mutation.

## Exact staging boundary

Previous source `98f2439076765b651610b213799dea2cf122d6aa`, [CI #50722907050](https://github.com/HKcode22/ReplitTranvr/actions/runs/50722907050) passed all 4 jobs, Node 1021 passed/5 skipped. The owner confirmed actual branch execution on [#50722512474](https://github.com/HKcode22/ReplitTranvr/actions/runs/50722512474) at older SHA; do not infer a read-only current inventory from that probe.

**This new module has no actual live database receipt yet.** It will refuse until genuinely independently reviewed matching role-plan bytes and the existing reader secret are available at the exact source SHA. The existing Replit restricted PostgreSQL infrastructure remains the sole database; a new database, role grant or production write is not implied.

## Remaining today, distinct stages

**A engineering:** exact-head 4-job CI for I427/T424; branch-protected SOURCE/PRE/POST caller architecture still unfinished. **B actual commissioning:** current approved role plan with correct code SHA, actual read-only primary due/STOP census, predeadline recurring retention and existing backup relay live, source-specific signed authorization/rights/budget/STOP/one-use custody, independent T6 and protected branch host adapter. **C prospective:** real HTTP200/204, independent original custody, cutoff-safe T6, POST/physical semantics, 16 authentic feature slots and Packet A/B, expiry/yield measured after first lawful acquisition, not falsely required as prelaunch historical proof.

Do not disable F015/W067/H067 refusal, replay any uncertain original, grant permissions, flip default main's paid child, merge main/pilot, alter relay or claim paid go on a nonpaid observer.
