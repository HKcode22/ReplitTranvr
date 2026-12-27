# UV022: remaining work before go-live (updated 2026-12-26, S291)

Requirement-by-requirement state is in [UV022_GOVERNANCE_REMAINING_WORK.md](UV022_GOVERNANCE_REMAINING_WORK.md)
(newer, S294). This file holds the go-live steps and dates.
Change the state here and nowhere else. An item is DONE only when its proof exists.

**Target (owner):** Cycle 2 collects on its signed dates, with no date move. Cycles 3, 4, 5 and later
must then run without daily owner commands.

**Status (2026-12-27):** Cycle 2 is loaded and switched off. Day preparation and publication are
released and ran once in production with nothing due. The preservation review for T-6h and T-90m is
re-issued for Cycle 2 (S-1); the preserved record itself has not yet been written in production.
The T-6h/T-90m preservation and enrollment jobs admit Cycle 2 in production (nothing due).

**Switching Cycle 2 on is the real go decision** (section 6, step 7; deadline Dec 30 16:00 Pacific).
Without it no airport is drawn. With it, assume paid requests start by themselves from Dec 31 15:45
Pacific: the paid job's code pin (`UV022_APPROVED_SOURCE_CODE_SHA`) is moved by every release, and
the arm secrets were set for Cycle 1 (`V39_PHASE6_PROCESS_ARMED`, last set Dec 8). Secret values
cannot be read back. To load and switch on without spending, set that arm secret to 0 first.

Still missing: the T24 witness, settled outcome labels (S-2, S-3), recovery, alerts and a full
mock-provider rehearsal. UV022 is not yet proven end to end.

## 1. Dates that cannot move

| UTC | Pacific | What |
|---|---|---|
| 2026-12-27 04:00 | Dec 26 20:00 | Cycle 1 ends |
| 2026-12-27 09:23 | Dec 27 01:23 | Relay lease renewal job runs (read it back) |
| 2026-12-29 00:00 | Dec 28 16:00 | Wake window opens: scheduled lanes start running for Cycle 2 |
| 2026-12-30 00:00 | Dec 29 16:00 | First airport draw may run |
| 2026-12-30 08:00 | Dec 30 00:00 | Current relay leases end unless renewed |
| 2026-12-31 00:00 | **Dec 30 16:00** | **Signed deadline for the first draw** |
| 2026-12-31 23:10 | Dec 31 15:10 | Calendar staging and switch-on are refused after this |
| 2026-12-31 23:45 | Dec 31 15:45 | First provider request |
| 2027-01-02 00:00 | Jan 1 16:00 | First service day |

## 2. Producer and automation

| ID | Work | State | Left |
|---|---|---|---|
| P-1 | Producer libraries from `main` | DONE | 60 files unchanged, 29 `main` test suites pass |
| P-2 | Airport draw job, started by the relay | BUILT | one production run read back. Off switch: variable `UV022_DRAW_INTENT_DISABLED=1` |
| P-3 | 31-day calendar and cost ceilings from the cycle package | BUILT | production login check and run |
| P-5 | Cycle turnover, with check and restore, run from the workflow | BUILT (S289) | production run |
| P-10 | Switch a staged cycle on and off | BUILT (S289) | owner signature, production run |
| P-4 | Day preparation and signed publication, started by the relay | BUILT (S291) | PostgreSQL 16 CI pass, one production day read back. Off switch: variable `UV022_SOURCE_DAY_INTENT_DISABLED=1` |
| P-6 | Package generator: day plans, daily policy, signing policy, trust, pins | BUILT (S291) | run the package job, store the values in the protected environment |
| P-7 | T24 witness job | TODO | without it the T-24h sample is missing |
| P-8 | Recovery of a task whose worker died | TODO | `main`'s lease watchdog, or proof UV022 covers it |
| P-9 | Relay starts prepare/publish and witness on its clock | PARTLY (S291) | prepare/publish has its wake lane; T24 witness waits on P-7 |

## 3. How preparation works (S291)

- `scripts/uv022-cycle-package.mjs` (job `UV022_BUILD_CYCLE_PACKAGE_NO_PROVIDER`) reads the staged
  rows and airport timezones and writes the policy, trust and pin values as an artifact. They are
  stored as **environment** secrets on `phase6-protected-runtime`. The repository-level values from
  Cycle 1 are left alone, so deleting the environment secrets reverses it.
- The package is tied to the commit that staged the calendar, so a later release needs no new package.
- `scripts/uv022-day-publication.mjs` (job `UV022_PUBLISH_DUE_DAY_SOURCE_NO_PROVIDER`) takes the
  nearest day that has its four airports, is not yet published and starts within 48 hours, then
  prepares, signs, publishes and reads it back. A day with a request less than 30 minutes away can no
  longer be prepared; the run fails and names it.
- Proof: CI job `pg16-day-publication`, on PostgreSQL 16 with the authentic SQL from `main`.

Changing cycle changes the role plan too: it carries the manifest digest every collection job
checks. After the package values are stored, regenerate the role plan and confirm that only that field
moved. This is part of A-1.

The T24 witness (P-7) reads a `nativeLaterReview` section of the daily policy. Changing the daily
policy after a day has been published needs a signed predecessor transition, so decide P-7 before
the first publication (about Dec 29 to 30) or add it through that transition.

## 4. Scientific

| ID | Work | State |
|---|---|---|
| S-1 | Packet B review bound to the Cycle 2 manifest (the PRE job refuses another) | BUILT (S292), owner approved 2026-12-26: same field rules, new manifest. Not yet proven by a production PRE fragment |
| S-2 | POST values: reviewed route, settlement scope, policy review, association policy, recovery references | TODO, owner approval |
| S-3 | POST automatic dispatch, and PRE attestation on time | TODO |
| S-4 | Later-horizon waiver: without a T24 witness, are T-6h and T-90m kept? | TODO, owner approval |

## 5. Engineering, architecture, operations

| ID | Work | State |
|---|---|---|
| A-1 | Cycle 3 onward: standing authorization runs turnover, packaging, staging and switch-on | TODO, after Cycle 2's first day |
| O-1 | Freshness and stall alerts | TODO |
| O-2 | Full rehearsal with a mock provider: draw, prepare, publish, SOURCE, PRE, POST, label, expiry | TODO |

Past failures that each need a test before go-live:

| Recorded failure | Test |
|---|---|
| Dec 8: 182 timely source bindings, zero cutoff-safe PRE | O-2 asserts a PRE fragment before cutoff at each horizon |
| Dec 13: 1,428 slots elapsed unreserved | P-9 fault test: missed ticks, slow job, restart; every lost slot reported by name |
| Dec 13: 103 PRE fragments, zero complete bundles or outcomes | O-2 asserts a settled POST label joined to its PRE fragment |
| Raw data expired before anything durable existed | O-2 expires raw data and rereads fragment and label |
| Cancelled flights labelled "not delayed" | fixed (S284), has a test |
| No signed day published, collection stopped quietly | O-1 |
| Relay pin differs from branch head, everything defers quietly | O-1 |
| Cron lease expiry stops the clock | fixed (S276), has a test |

## 6. Production steps for Cycle 2 (after the last code change and release)

Release checks: five CI jobs, then actors 9 scopes and 1 session. Run from the workflow `phase6-private-transport-two-login-readonly-manual.yml`, confirm
`UV022_CYCLE_STAGE_NO_PROVIDER`. Writes run only on the released commit.

| Step | `stage_mode` | Writes | Needs |
|---|---|---|---|
| 1 | `check-logins`, `preview`, `check-turnover`, `check-enable` | nothing | DONE Dec 26, results below |
| 2 | `disable` | switches Cycle 1 off | DONE Dec 26 |
| 3 | `turnover` | moves Cycle 1 rows to history | DONE Dec 26, batch `daffa5c2-362a-48a4-b753-973d222d8dc0` |
| 4 | `calendar`, then `readback-calendar` | 31 days, disabled | DONE Dec 26, read back |
| 5 | `cost`, then `readback` | cost ceilings, disabled | DONE Dec 26, read back |
| 6 | `check-enable` | nothing | DONE Dec 26: `readyExceptSignature: true` |
| 7 | `enable` | switches Cycle 2 on | owner yes, stage digest `1a6015a8b8a65beea05b0e9747ec52489ea3ea3e347dac89032169ee97047543`, owner calendar signature |

Reverse: `disable` (needs nothing, stops new draws). To bring Cycle 1's rows back, turn Cycle 2 over
first (before it has finished this needs the variable `UV022_ABANDON_UNFINISHED_CYCLE=1`), then
`turnover-restore` with Cycle 1's manifest digest. No step calls the provider.

The signature the owner made on Dec 26 (S266) was over the same calendar and manifest. To produce the
line for step 7, on the machine that holds the key:

On the Mac, pull first so the settings file carries the new fingerprint:

```bash
cd ~/uv022-signing/repo && git pull && node scripts/uv022-owner-calendar-approve.mjs config/phase6b/cycle-02/stage-settings.json ../calendar-key.pem
```

## 7. Plan by day (Pacific)

- **Dec 26:** P-1, P-2, P-3, P-5, P-10 built.
- **Dec 27:** P-4, P-6, P-9. Read back the lease renewal.
- **Dec 28:** owner approvals, P-7, P-8, S-1 to S-4.
- **Dec 29:** O-1, O-2, fix what they find, release, freeze the branch, then section 6.
- **Dec 29 16:00 to Dec 30 16:00:** the first draw runs and is read back.

If draw, day preparation and source collection are ready but POST or T24 is not, those three still
start on time and the missing lane is reported.

## 8. Hard-coded values

Rule: nothing about a particular cycle goes in code or database constraints. Every production change
has a written reverse step.

| Found | State |
|---|---|
| Day-plan folder fixed to `cycle-01` | fixed |
| Budget stage required globally empty tables | fixed |
| Calendar writer accepted only Cycle 1's pair-order direction | fixed: 3 and 2 either way |
| Cost writer and readback counted every cycle's rows | fixed: per manifest |
| Draw washout had no window end for an airport picked in an earlier cycle | fixed |
| Scheduled lanes ran, and failed, between cycles | fixed: the window comes from each cycle's settings |
| Database login names typed in 13 files | fixed: one list |
| Study design digests typed in five files | fixed: one module |
| `main` base commit typed six times in CI | fixed: once |
| Access end date | variable `UV022_SOURCE_ACCESS_NOT_AFTER_UTC` |
| A staged cycle was tied to the commit that staged it | fixed: later steps reuse the staged commit |
| Cycle 2 package generator reads `cycle-02` paths | the package and runner find the cycle from its settings; the candidate builder itself is still Cycle 2's, TODO with A-1 |
| `post-custody-census` installed SQL body names one login | kept: changing it means reinstalling the database function |
| Unchanged `v39_*` copies from `main`, blob and function pins, seed beacon id | kept: integrity checks |
| `main`'s dated Day 1 exception | kept (owner's request); it cannot fire again |
| 31 days and daily unit limits, also in database constraints | kept: study design |

Old candidate scripts (`uv022-successor-migration-bundle.mjs`, the cycle `1 or 2` candidates and the
Cycle 1 scheduler) are not run by any workflow. They stay until the owner decides.

## 9. Why this list exists

Commit `e76c1278d` (2026-12-14, "UV022 clean collector restart") deleted 4,188 files and kept
governance plus an offline policy core. The collecting side was rebuilt afterwards; the producing side
was not. During Cycle 1 the producing jobs ran from `main`. `main` has 550 server files, mostly pilot
and gate code that is not needed. The producer core is 61 files, now on this branch.

## 10. Design: how cycles share tables

Calendar, draw and day-claim rows are keyed by run day 1 to 31. Turnover moves the finished cycle's
rows into insert-only history labelled by its manifest, and the next cycle is staged into the empty
tables. No table changes shape, any number of cycles works, and restore moves the rows back. Signed
payload bytes are never copied into history. Flight data is keyed by manifest and is not touched.

## 11. Production state on 2026-12-26, and not verified

- Cycle 1 switched off and moved to history. Cycle 2's calendar and cost ceilings are loaded,
  switched off, and match an independent readback. No open work; the request guard reads back OK.
- The first calendar signing key was lost with the Replit `/tmp`. The owner made a new one on the Mac
  (`~/uv022-signing/`); its fingerprint is in the cycle settings.
- The daily jobs' plan audit (`uv022-cycle-plan-audit.mjs`) still checks only Cycle 1's frozen files.
  It does not block Cycle 2; it has to follow the cycle with A-1.
- Not verified: the draw, prepare, reader and publisher logins in a real run, and a real relay lease
  renewal.

## 12. Later, not UV022

FAA and BTS data for Phase 7B. UV022 keeps records joinable by flight, airport and UTC time.
