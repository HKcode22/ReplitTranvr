# S248 — real defect found: successor migration bundle cannot run under one identity

Parent 2aee948d3782f026f649ab7830b930f90b99fa6d (reverted in this commit: e17c5f261..21932bd73).

## What was attempted

`scripts/uv022-successor-migration-bundle.mjs` (S247) concatenates five independently-tested
candidate builders (authorization history, private epoch namespace, calendar/draw namespace,
cycle-aware retention, disabled rollover) into one BEGIN..COMMIT transaction. Every builder had
been proven correct in isolation (S172-S247), but the *combined* transaction had never actually
been executed — only compiled to a digest. This entry added `tests/successor-migration-bundle-pg16.mjs`
to execute it for real, for the first time, against the disposable PG16 CI fixture.

## What it found

The combined transaction **cannot run under one database identity as currently composed**.
Only the disabled-rollover component's own guard statement requires the non-superuser
`neondb_owner` identity (that is the existing, deliberate G11/G16 safety property: a real
non-superuser table-owner login must execute the rollover). The other four builders' DDL
(calendar/draw namespace, private epoch namespace, retention candidate, authorization history)
were written and individually tested running as the admin/superuser connection, and touch
tables (`clean.adb_phase6_calendar_day`, `clean.adb_sampling_draw`, and others) that
`neondb_owner` has no privilege on. Hosted CI run
[51890876127](https://github.com/HKcode22/ReplitTranvr/actions/runs/51890876127),
`pg16-authentic-sql-contracts` job, failed with:

```
error: permission denied for table adb_phase6_calendar_day
```

This is not a test-harness bug (the earlier S236/S237/S247 individual-component evidence is
unaffected and remains accepted) and not something to patch over with broader fixture grants
without a real answer: it is a genuine, previously-unverified gap in the combined bundle's own
design. Whoever actually commissions this migration must decide one of:

1. Run it as several separate transactions, each under the identity its own component already
   requires (loses the original "one atomic transaction or nothing" guarantee the bundle's own
   comment states as a goal), or
2. Grant `neondb_owner` (or whichever identity ultimately runs it) the specific additional
   privileges the other four builders need on their tables, then re-verify the combined form
   under that identity, or
3. Keep the rollover's non-superuser guard but move everything else to run first, as superuser,
   in a separate preceding transaction, with only the already-landed state handed to the final
   non-superuser rollover transaction — i.e., accept that "one combined transaction" was the
   wrong shape for this candidate from the start.

No production SQL, credential, or role was touched; the disposable fixture test that surfaced
this was reverted in this same commit rather than left failing. The revert does not undo or
reopen any other G11/G14/G16 engineering (S230-S247 individual-component evidence stands).
