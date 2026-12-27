# UV022: remaining work to go live (opened 2026-12-26, S286)

This is the single list of what is left. It replaces section 19 of the master plan and every G/D list.
An item is DONE only when its "proof" column has been produced. Update the state here, nowhere else.

**Target (owner, 2026-12-26):** Cycle 2 collects on its signed dates. No date move.
First airport draw due **2026-12-31T00:00Z (Dec 30, 16:00 Pacific)**. First provider request
2026-12-31T23:45Z. Cycles 3, 4, 5 and later must then run without daily owner commands.

## 1. Why this list exists (re-audited, confirmed)

Commit `e76c1278d` (2026-12-14, "UV022 clean collector restart") deleted 4,188 files and kept
governance plus an offline policy core. The collecting side was rebuilt afterwards. The producing
side was not. UV022 therefore has no code that stages a calendar, draws airports, prepares a day's
queries or publishes a signed day. During Cycle 1 those ran from `main` (schedules, last week of
collection: day prepare/publish 116 runs, early draw 18, later enrollment 116, T24 witness 115, lease
watchdog 117, bounded PRE tick 116, upcoming-queue dispatcher 116).

Size today: `main` server 550 files, UV022 server 48. Most of the difference is pilot and gate code
that is not needed. The producer core that is needed is **61 files, about 18,000 lines**.

## 2. Rules for this work

- **Nothing about a particular cycle goes in code or in database constraints.** Dates, hashes, cycle
  number, unit caps and airport pairs come from the signed cycle package. No `cycle IN (1,2)`.
- Every production change has a written reverse step, is rehearsed on a disposable PostgreSQL 16
  first, and runs only after the owner's yes in chat.
- Port `main`'s tested producer. Do not rewrite it. Keep file names so each port can be diffed
  against `main` 7c17d960b.
- One database, the existing GitHub Actions, the existing relay clock. No new service or provider.
- `main` does not move.

## 3. Design decision: how cycles share the tables

Calendar, draw, day-claim and day-index rows are keyed by run day 1..31, so Cycle 1 rows block
Cycle 2. The unapplied candidate (`uv022-successor-migration-bundle.mjs`) adds a column limited to
cycles 1 and 2 and writes both cycles' hashes into table constraints. **Superseded.**

Replacement, "cycle turnover": in one transaction, move the finished cycle's day-keyed rows into an
insert-only history table labelled by its manifest hash, then stage the next cycle into the empty
tables. No table shape changes, any number of cycles, existing queries unchanged, and reversible by
moving the rows back. Signed payload bytes are not copied into history, so no retention period is
extended. Flight data tables are already keyed by manifest and are not touched.

## 4. Work items

| ID | Work | Proof needed | State |
|---|---|---|---|
| P-1 | Port the producer libraries (61 files) into UV022 | imports resolve, unit tests pass | DONE (S286): 60 files unchanged from `main` plus a refusing `server/db.ts`; all import; 29 `main` suites, 283 tests pass, 30 PG tests skipped (`npm run test:producer`) |
| P-2 | Early airport draw job on UV022 | PG16: draws for day 1, refuses a redraw | BUILT (S288): `scripts/uv022-cycle-draw.mjs`, one job in the branch workflow, started by the relay wake; off switch `UV022_DRAW_INTENT_DISABLED=1`. Left: read back one production run |
| P-3 | Calendar and budget staging from the signed cycle package | PG16: 31 days staged from the Cycle 2 package bytes | BUILT (S288): `scripts/uv022-cycle-stage.mjs`, `config/phase6b/cycle-02/stage-settings.json`; CI stages two synthetic cycles; Cycle 2 package compiles to its signed manifest. Left: production login check, production run (owner yes) |
| P-4 | Day prepare and signed publication job | PG16: a day is prepared, published and read by the UV022 SOURCE consumer | TODO |
| P-5 | Cycle turnover command (section 3), with reverse | PG16: Cycle 1 shelved, Cycle 2 staged, reversed, staged again | BUILT (S287): `scripts/uv022-cycle-turnover.mjs`; turnover and exact restore pass on `main`'s real schema in CI. Left: install and run in production (owner yes), and staging the real Cycle 2 package (P-3) |
| P-6 | Cycle package generator: day plans, daily policy, signing policy, trust, secret values, all from one signed input | same input gives same bytes; no date or hash typed by hand | TODO |
| P-10 | **Switch the staged cycle on** (authorization `enabled`). `main`'s enable step is tied to one old commit and an approval ledger, and is not on UV022. Nothing draws or collects until this exists | PG16: staged cycle enabled, refused without approval, reversible | TODO, next |
| P-7 | T24 witness job (T-24h horizon is not commissioned on UV022) | PG16: T24 fragment witnessed | TODO |
| P-8 | Stuck-task recovery (`main` lease watchdog) or proof UV022 already covers it | fault test: killed worker's task is finished or marked lost | TODO |
| P-9 | Coordinator dispatches draw, prepare/publish and witness on the relay clock | a relay tick starts each job with no owner command | TODO |
| S-1 | Packet B policy set bound to the Cycle 2 manifest (PRE job refuses another) | PRE runtime accepts it | TODO |
| S-2 | POST values: reviewed route, settlement scope, policy review, association policy, recovery references | preflight passes; POST settles a rehearsal flight | TODO |
| S-3 | POST automatic dispatch, and PRE attestation on time | label produced for a rehearsal flight | TODO |
| S-4 | Standalone later-horizon waiver: decide, or T-6h/T-90m without a T24 witness is lost | named test both ways | TODO |
| A-1 | Cycle 3 onward: standing authorization applies turnover and package generation (AUTO-1c to 1f) | PG16 rehearsal of cycle N to N+1 with no new code | TODO, after first Cycle 2 day |
| O-1 | Freshness alert and stall alert armed | a deliberately stopped collector raises an alert | TODO |
| O-2 | Full rehearsal: draw, prepare, publish, SOURCE (mock provider), PRE, POST, label, expiry | one flight ends with features and a label after raw data expired | TODO |

Hard-coded values (owner rule, section 2). Removed: the budget stage's "no earlier cycle" assumption.
`main`'s one-off Day 1 late registration was closed in S287 and then restored unchanged at the owner's
request: it is dormant. Test data for the producer tests lives under `tests-producer/fixtures/`.
Still to check in P-2 to P-6: fixed airport-pair selection hashes in the crossover and geometry
libraries, and date literals left unreachable behind the closed gate.

### Hard-coded audit of `server/`, `scripts/`, workflows (2026-12-26, pattern scan of dates, hashes, ids, day numbers, folders)

| Found | Effect | State |
|---|---|---|
| Runtime day-plan folder fixed to `cycle-01` | Cycle 2 refused | fixed (`cabfe5f`) |
| Budget stage required globally empty tables | only the first cycle could ever stage | fixed |
| `main`'s dated Day 1 exception | none: its checks require one past cycle's dates, so it cannot fire again | restored unchanged (owner, 2026-12-26); test proves later clocks and calendars are refused |
| Access end `2027-02-14` typed into code | Cycle 3 would stop | fixed: variable `UV022_SOURCE_ACCESS_NOT_AFTER_UTC`; database role expiry still needs the owner at Cycle 3 |
| `uv022-primary-cycle-intent-scheduler.mjs` is Cycle 1 only | none: no workflow runs it | owner to decide on removal |
| Cycles `1 or 2` candidate migration scripts | none: never applied; superseded by turnover | owner to decide on removal |
| Cycle 2 package generator reads `cycle-02` and one checkpoint | no Cycle 3 package | P-6 |
| Calendar writer required exactly 3 pairs control-first, 2 alternative-first (Cycle 1's direction) | Cycle 2 (2 and 3) refused | fixed (S288): 3/2 either way. The package generator (P-6) must keep 3/2 |
| Cost writer and its readback counted every cycle's ledger rows | second cycle refused | fixed (S288): counted per manifest |
| Draw washout had no window end for an airport last picked in an earlier cycle | Cycle 2 Day 1 refused | fixed (S288): 6 h upper bound; an unmatched pick inside a cycle is still refused |
| Airport-pair selection hash pinned in four libraries | changing the study's airports needs a code change | kept: it is the frozen study design |
| Commit and file-content pins, seed-beacon chain id | integrity checks | kept on purpose |

Not covered by the scan: numeric limits (31 days, daily units) that also sit in database constraints.

## 5. Past failures that must have a test before go-live

| Recorded failure | Test |
|---|---|
| Dec 8: 182 timely source bindings, **zero** cutoff-safe PRE | O-2 asserts a PRE fragment committed before cutoff at each horizon |
| Dec 13: 1,428 slots elapsed unreserved | P-9 fault test: missed ticks, slow job, restart; report every lost slot by name |
| Dec 13: 103 PRE fragments, **zero** complete bundles or outcomes | O-2 asserts a settled POST label joined to its PRE fragment |
| Raw data expired before anything durable existed | O-2 expires raw data and rereads the fragment and label |
| Cancelled flights labelled "not delayed" (fixed S284) | existing test |
| No signed day published, collection stopped quietly | O-1 |
| Relay pin differs from branch head, everything defers quietly | O-1 |
| Cron lease expiry stops the clock (fixed S276) | existing test |

## 6. What only the owner can do

| When | Action |
|---|---|
| After the last code change and release, ideally Dec 29 before 16:00 Pacific | Say yes to the production turnover, then calendar staging, cost staging and switching the cycle on |
| Planned Dec 28 | Approve the content of S-1, S-2 and S-4 (I draft it) |
| If a package step needs the calendar signing key | Run one signing command |

The staged record stores the release commit and the readback refuses a different one, so staging comes
after the last code change. The first draw can run from Dec 29 16:00 Pacific once the cycle is on; the
signed deadline is Dec 30 16:00 Pacific.

## 7. Plan by day (Pacific)

- **Dec 26:** this list, P-1, P-2, P-3, P-5.
- **Dec 27:** P-10, P-4, P-6, P-9. Confirm the relay lease renewal (below).
- **Dec 28:** owner approvals, P-7, P-8, S-1 to S-4.
- **Dec 29:** O-1, O-2, fix what it finds, release, freeze the branch, turnover, staging, switch on.
- **Dec 29 after 16:00 to Dec 30 16:00:** the first draw runs and is read back.

If the draw, day preparation and source collection are ready but POST or T24 is not, those three
still start on time and the missing lane is reported, not hidden.

**Relay lease.** Both managed Cron leases end **2026-12-30T08:00Z**, before the first draw. The relay's
daily `cron-lease-rolling.yml` (09:23 UTC, armed, ceiling 2027-02-21) should renew them to
2027-01-13. Manual dry runs on Dec 26 say it would; no real renewal has run yet. Read back the Dec 27
scheduled run.

## 8. Not verified yet

Which migrations and Cycle 1 rows production actually holds; whether the two staging logins and the
draw login still work (their secrets exist, dated November); whether production grants let the draw
login read the authorization row.

## 9. Later, not part of UV022

FAA and BTS data for Phase 7B (owner, 2026-12-26). UV022 keeps records joinable by flight, airport
and UTC time; nothing else is built for it now.
