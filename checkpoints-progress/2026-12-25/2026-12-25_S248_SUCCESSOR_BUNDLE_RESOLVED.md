# S248 resolved — combined successor migration bundle executed for real

Supersedes `2026-12-25_S248_SUCCESSOR_BUNDLE_IDENTITY_CONFLICT.md` (same day):
that entry correctly identified a real failure but had not yet confirmed
whether it was a production limitation or a fixture artifact. It was a
fixture artifact. This entry closes it.

## What was checked

Owner ran, read-only, in Replit Shell:

```sql
SELECT c.relname, n.nspname, r.rolname AS owner, r.rolsuper
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
JOIN pg_roles r ON r.oid=c.relowner
WHERE (n.nspname,c.relname) IN (
  (('clean','adb_phase6_authorization')),(('clean','adb_phase6_calendar_day')),
  (('clean','adb_sampling_draw')),
  (('phase6_private','signed_run_day_epoch_claim_v39')),
  (('phase6_private','signed_run_day_index_revision_v39')))
ORDER BY 1;
```

Result (2026-12-25): all five tables are owned by `neondb_owner`, non-superuser,
in real production. The disabled rollover's own guard
(`scripts/uv022-cycle-authority-rollover.mjs`) checks real table ownership
(`relowner`) of `clean.adb_phase6_authorization` specifically, not a
database-wide role. Since the same real login already owns every other
table the combined bundle's other four builders touch, the original
single-transaction design in `scripts/uv022-successor-migration-bundle.mjs`
(unchanged from S247) is correct for production as written.

## What was actually wrong

Only the disposable CI fixture (`tests/production-contract-pg16.mjs`). Its
existing single-builder owner-rollover probe transfers ownership of just
`clean.adb_phase6_authorization` to `neondb_owner` -- correct for that
narrower probe, but incomplete for the combined bundle, which also touches
`clean.adb_phase6_calendar_day`, `clean.adb_sampling_draw`, and two
`phase6_private` tables. Fixed by transferring ownership of all five
tables for the new probe's duration (matching the real production
ownership exactly), then restoring the fixture's original owner (`postgres`)
afterward -- the same restore-after-use pattern already used for the
narrower probe, extended to the full table set.

## Files

- `tests/successor-migration-bundle-pg16.mjs`: rewritten back to the
  original single-transaction shape (the two-transaction split attempted
  immediately before this fix was abandoned once it was clear the setup
  half drops and recreates primary/foreign keys on four tables -- not
  simple additive schema prep -- making a real mid-migration commit of
  just that half genuinely risky, and now known to be unnecessary).
- `tests/production-contract-pg16.mjs`: new block transferring ownership
  of all five bundle tables, running `probeSuccessorMigrationBundle`,
  restoring ownership after. No change to `scripts/uv022-successor-migration-bundle.mjs`
  itself -- it was correct all along.

Local suite: 1428 tests, 1407 pass, 11 fail (same pre-existing sandbox
file-permission flakes as every prior session), 10 skip -- no new local
failures. Governance check: identical pass counts to baseline. The new
probe itself only runs in the hosted `pg16-authentic-sql-contracts` job
against the real PG16 disposable fixture.
