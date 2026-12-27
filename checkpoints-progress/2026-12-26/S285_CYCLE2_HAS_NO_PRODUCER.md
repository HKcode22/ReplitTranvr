# S285: UV022 cannot collect Cycle 2, because nothing on this branch produces the work (2026-12-26)

## Finding

UV022 consumes collection work. It does not create it.

- No file on this branch inserts airport draws, calendar days, allowed queries or the cycle budget
  (`git grep` for `INSERT INTO clean.adb_sampling_draw`, `adb_phase6_calendar_day`,
  `phase5_fids_allowed_query_v39`, `phase5_fids_cycle_budget_v39`: no match), and none publishes a
  signed run-day index or a signed source-day packet. `signed-day.mjs` inserts only review packets.
- Those writers live on `main`: the calendar/budget stage, the early airport draw
  (`phase5-six-slot-approved-early-four-airport-draw.yml`) and the day preparation and publication
  (`phase6-nonpaid-source-day-prepare-publish.yml`). Those workflows are disabled. The day producer
  last ran at 2026-12-23T02:10Z. Which Cycle 1 days were published ahead of that is not verified.
- The prepare, PRE and PRE-attestation runtimes loaded day plans from `config/phase6b/cycle-01` by
  name. Fixed here (below). `config/phase6b/cycle-02` still holds no day plans.

Earlier master plan section 19 and earlier chat summaries did not list the producer. That was wrong.

## Dates

The signed Cycle 2 package (manifest 271b98b9..., calendar 18651d86...) needs its first airport draw
by 2026-12-31T00:00Z and its first provider request at 2026-12-31T23:45Z.

## Two other corrections

- The four POST database URLs are not missing. They exist as repository secrets (set 11-15 and
  11-20). Whether those logins still work is not verified.
- The PRE preservation policy (`P6_PHASE7_PRE_POLICY_BASE64`, set 11-22) must name the manifest in
  force (`parseReviewedNativePrePolicy`). A new cycle therefore needs a new owner-reviewed Packet B
  set, not only new day plans.
- The cycle-switch files build SQL only. No command applies them yet.

## Fixed in this batch

`loadOriginalSignedDayPlans` now takes the folder whose day-1 bytes the pinned daily policy names
(`signedCycleDirectory`), and refuses on no match or two matches. All 31 hashes are still verified by
`loadUv022EnrollmentCalendar`. Full suite: 1461 tests, 1451 pass, 0 fail, 10 skipped.

## Proposed route (not built, not run)

Reuse `main`'s producer instead of rewriting it: a side branch from `main` 7c17d960b, dispatched by
`workflow_dispatch` against that branch, so `main` does not move. Schedules do not fire on a side
branch, so the relay or coordinator has to dispatch it. A pattern scan of the producer and draw
import closure (157 files) found 12 files touching the calendar, draw or claim tables, 18 naming
`refs/heads/main`, 9 with fixed late-2026 timestamps and 6 reading the plan folder. These are places
to inspect, not a confirmed edit list. Cycle 1 rows already occupy run days 1..31, so the cycle
namespace has to reach production first (owner's explicit yes, after a PG16 rehearsal).

## Recommendation (owner decision pending)

Do not chase January 2. Build and rehearse the producer, then compile a new Cycle 2 candidate with
later dates and have the owner sign it. Do not retime the signed files. Nothing has been collected
for Cycle 2, so a later start loses no Cycle 2 data.

## Read for this finding

Read: the four owner assembler tools, the PRE policy loader, `uv022-pre-attest-execution.mjs`, both
Cycle 2 assembly scripts, the rollover file headers, the prepare runtime. Searched only, not read in
full: `main`'s producer and its imports.
