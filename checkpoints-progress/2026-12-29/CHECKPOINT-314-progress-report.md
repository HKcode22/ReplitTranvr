# CHECKPOINT-314: where UV022 stands, Tuesday Dec 29, 4:00 PM Pacific

## Where to look

- Checklist: `checkpoints-progress/UV022_GOVERNANCE_REMAINING_WORK.md`. 129 items, 69 done, 60 open.
- Release acceptance report: `checkpoints-progress/UV022_CYCLE2_RELEASE_ACCEPTANCE.md`.
- The newest copies are on branch `uv022-scratch/outcome-wiring`. They reach the release branch
  `phase6b/uv022-clean-restart` with release 90. A release is needed because collection stops if the
  release branch moves without its pin.

## Releases

| Release | Commit | State at time of writing |
|---|---|---|
| 88 | `678d4ac8` | released, all jobs succeeded. This is what runs now |
| 89 | `32147897` | pushed to the release branch; CI still running; the relay's pin has not moved yet |
| 90 | not started | the commits below marked "waiting" |

## Done today since release 88

| What | Why it matters | State |
|---|---|---|
| Test that each day is picked up before its first outcome request | labels | release 89 |
| Alarm when a finished day asks for no outcomes or matches none | labels would be lost silently | release 89 |
| Cycle 3 built by rule (dates, airport check, public random seed) | no typing, no witness | release 89 |
| One standing approval instead of a signature per cycle | you sign once | release 89 |
| Release register entries for seven releases | Phase 6B section 9 | release 89 |
| A stopped cycle can be switched back on | stop was one-way after Day 1 | waiting |
| Age of the board reading at the cutoff kept | cannot be rebuilt later (f.8 section 13) | waiting |
| Writer check names missing history tables | missing tables were silent | waiting |
| Release acceptance report | the one deliverable from your notes never written | waiting |
| Checklist items 109 to 129; item 39 closed | list was missing these | waiting |
| Remaining analysis settings fixed before any outcome | no choosing after looking | waiting |
| Backup clock keeps its own schedules on (relay PR 55) | GitHub switches them off after 60 quiet days | merged, live |

Local tests after these changes: 1,662 passed, 0 failed, 11 skipped.

## Not done

- Release 90, and after it: re-approve the third input list (it gained one input) and run the writer
  check to see whether the two history tables exist in production.
- Cycle 3 is not hands-free. Its files, protected values and role plan still need a release before
  Feb 18, and nothing yet switches cycles by itself (checklist items 125, 126, 128).
- Governing documents not read line by line: the long recovery, repair, causal and simplification
  registers, the source library, and parts of the f.8 plan and regression index. The checklist can
  still be missing something from them.
- Nothing has been collected in production. No claim here is proved on real Cycle 2 flights.

## Your steps before launch

| Item | Step | Command needed |
|---|---|---|
| 79 | read your plan's name, price and renewal on the RapidAPI billing page | none |
| 83 | agree shared units with Mahid and Almurtada | none |
| 91 | read the acceptance report and accept or refuse | none |
| 115 | check both GitHub access tokens expire after Feb 21, at github.com/settings/personal-access-tokens | none |

No Replit or Mac command is needed from you right now.

## Dates

Airport draw: due from Jan 2, 4 PM, should be done by Jan 3, 4 PM Pacific (runs by itself).
First paid request: about Jan 5, 9:45 AM. First service window: Jan 5, 4 PM. Last: Feb 17 (Pacific).
