# Original Day8 exact-process owner handoff — I171/T168

## Purpose and current boundary

The owner asked to continue after the I170 read-only audit was complete. The
remaining lifecycle work is a coordinated transition from the original idle
9184d39 Day8 process to the reviewed successor. I170 remains observational;
its dated receipt is not permission to signal a later process or delete a lock.

The original runner exclusively creates day8-validation.lock and removes it
on normal cleanup. It has no parent signal handler. An external SIGTERM can
therefore leave the lock behind. A process listing, remembered PID or simple
kill/delete/relaunch command cannot establish a safe transition.

I171/T168 implements a separate bounded handoff around the existing runner.
It does not introduce another study, queue, credential, policy, migration,
commissioning operation, paid allowance or original date. The fixed original
Day8 receipt scope remains 0f6d691ade52793c88b37b5217795c5bc7516da8.
Actual original owner access is unavailable in this session, so no process
signal, lock transition or successor launch in Replit is claimed.

## Exact predecessor engineering evidence

Candidate344af45b653688e5821e3d5b36a4650cd869c98a completed34/34 expected
first-attempt workflows:41 successful jobs and22 deliberately skipped
protected/manual jobs, with no failures, pending or missing paths. Tested
merge541e0bc213c38b242050a6dead44c87cd65738f2 and candidate share tree
2c4559d35a5332515e9d28cc3f8d2591a74a7264. Main remainedb7ca27f8.

The [frozen exact receipt](../reports/2026-11-29_344af45b_exact_ci.json)
preserves all34 paths and63 job identities. Actual hosted T167 passed38/38;
combined owner639/639, source offline4,794/274 skipped, independent safety
4,812/256 skipped, restricted V0091 PG16 12/12, conditional T24 PG16 8/8,
V0088 queue12/5 skipped, and owner SQL PG16 5/5. Overlapping selections
are not added. This is historical engineering evidence for344af45b, not
verification of the later handoff changes or actual scientific data.

## Reviewed handoff protocol

Complete immutable successor staging, dependency/credential-presence checks,
Linux pidfd capability checks and a fresh I170 audit before any signal.
Never inspect or copy the original process environment. Use the existing
owner Shell credentials and the original workspace dependencies without
printing their values. The approved pause and exact release remain mandatory.

A private durable handoff intent precedes the transition. Bind a Linux process
descriptor to the exact original process and start identity. Briefly stop only
that process, then verify its unchanged identity, empty admission journals,
original custody, absence of children and original preparation margin while
stopped. Abort resumes that same original process. The guardian also resumes
it if the coordinating parent disappears before termination, after30 seconds
of stopped-state inactivity, or on controlled SIGTERM/SIGHUP/SIGINT shutdown.
An uncatchable guardian kill or host loss still requires actual reconciliation;
no promise of automatic recovery from those conditions is made.

Only after the stopped-state checks pass may that same descriptor terminate
the original process. Independently establish exit, archive the authenticated
old lock and durably preserve its identity before retiring its active name.
Persist a launch-attempt marker before the one successor spawn. An ambiguous
interruption does not authorize a second launch or automatic rollback.

The existing successor bootstrap still independently checks its reviewed bytes,
deployed pins, active policy, original actor history, budget, account and
inventory. Its normal startup includes existing read-only DB/account activity;
the handoff must not describe those downstream operations as absent.

Successful adoption requires the new process/start identity, exact candidate
and runner bytes, its new exclusive lock, no active startup child and a newly
written original T24 waiting receipt with no prepared/admitted work. A spawn
ACK or old waiting receipt is insufficient. Original actor intent and journals
remain authentic; top-level diagnostic receipts can refresh through the
runner's existing append-only audit history.

## Validation status

The final dedicated T168 suite passed **19/19**, zero skipped or cancelled,
in31.626 seconds. It exercises real Linux process descriptors and signals:
positive one-successor transition; original receipt bytes and lock inode
archival; interruption before stop, while stopped, after exact exit, after
archive, after retirement and after launch intent; ambiguous startup refusal;
actual stdin disconnect,30-second inactivity and guardian SIGTERM recovery;
actor/run/intent/start-token drift; stale readiness and consumed original
margin. The positive successor actually writes and independently reads its
fresh receipt using the production-style atomic replacement.

Independent review inspected the transition and ran the initial12 cases,
seven added cases and corrected positive case. Those evolving subsets are
not summed as additional final tests. Root register/progress tests passed10/10.
Targeted ESLint, syntax/AST and whitespace checks passed. The same existing
source-diagnostics workflow now runs the dedicated real-process suite.

Review caught and corrected missing guardian shutdown cleanup, insufficient
startup proof, inherited environment exposure and a fixture that overwrote an
archived receipt in place. These were pre-execution implementation findings,
not actual production failures or new F identifiers. Exact final hosted CI
remains required for the successor; it will be recorded on PR987 without
substituting predecessor green. Actual owner adoption remains unobserved.

## Scientific, operational and calendar scope

All six P0 families, sixteen additional P1 scientific risks and ten components
remain incomplete. Inventory is59F/171I/168T/10C,22 narrowly closed and37
not closed. F029 still needs a qualified original scheduled/actual same-leg
source and the protected physical inspection/issuance adapter; the deployed
native issuer remains censored-only. A conditional Day8 result cannot supply
physical gate-out or repeated reliability by itself.

The latest actual study census remains10:35:15.717Z November29:180 timely
originals, all expired;10,998 historical member observations, zero linked or
cutoff-safe PRE and zero global derived objects. No new provider request,
production DB mutation, paid reservation or broad activation was initiated.

The prior [owner/retention checkpoint](2026-11-29_OWNER_ADOPTION_AND_RETENTION_RECURRENCE.md)
preserves F015's19:49 deadline breach despite independent cleanup. Later
retention46305855588 passed both jobs at20:20Z with zero due counts. Latest
independent draw46305778083 at20:19:55.960Z found nextDay8, seven selected
days and no missed indices; this does not prove scheduled cadence recovery.

The pre-window handoff requires completion before the existing I170 margin,
Tuesday December1 07:50 Pacific. Preparation opens08:00; first T24 is19:45,
full T24 readback22:05. First T6 isWednesday13:45, T90 Wednesday18:15,
earliest conditional POST Wednesday21:45 and final POST proof deadline
Thursday December3 00:20. These are original clocks, not a new schedule.
Broad Phase6 stays paused beyond Tuesday unless actual evidence supports
separate resumption. The existing cap remains32 units, with fresh budget,
STOP, identity, rights, witness and admission checks at each paid opportunity.

Hourly observation and the Tuesday review remain separate observers. They do
not supply owner credentials, guarantee future workspace liveness or replace
the exact private POST readback within its original custody window.

## Nov29 continuation — owner HOLD and diagnostic defect (existing F007/F010/F026)

The owner reported that the exact I171 handoff on candidate
`c9a3d83c79d2e3736e1c6fe4a30e4c868392deb1` returned
`HOLD_P5B_DAY8_HANDOFF_UNCERTAIN_KEEP_ORIGINAL_CUSTODY_NO_RETRY`. Their next
read-only diagnostic imported `audit.mjs` from `node --input-type=module -`;
the module's direct-entry guard attempted to realpath `-` and raised ENOENT
before the import completed. This is a diagnostic/import-guard defect, not
evidence about whether the earlier handoff reached a process transition.

The existing Replit Shell was inspected read-only. Its checkout was clean
`main` at `f8054d43a76db5ca0c9217a2851017196ba165b0`, ahead1/behind4 relative
to its configured remote and distinct from PR987's exact candidate. The
expected private custody root
`$HOME/.phase5b-day8-production-evidence/0f6d691ade52793c88b37b5217795c5bc7516da8`
was absent in that Shell. Running the exact pinned audit as a file (avoiding
stdin import) returned its old generic
`HOLD_P5B_DAY8_ADOPTION_AUDIT_UNAVAILABLE_NO_CHANGES`. Therefore this Shell
could not reconcile the original PID, lock, journal or prior transition.
That missing path does not establish that the process was never transitioned.
No handoff was replayed; no process was signaled; no lock or journal was
changed; no provider or database call was made. The stale Replit `main` was not
switched, reset or overwritten.

I171/T168 diagnostic follow-up fixes the shared direct-entry guard to treat
`-` as a non-file entry, adds stage-specific redacted audit and handoff HOLDs,
and records the actual failure stage and whether a process transition was
attempted in a bounded HOLD receipt. Regression tests cover stdin import,
missing custody, raw-error/path redaction and ambiguous successor startup.
Local checks on this macOS host passed44/44 portable or synthetic assertions;
18 Linux-specific live-process/CLI cases were skipped because Linux `/proc`
and pidfd semantics are unavailable here. Successor PR987 head
`49c4eb7dc5788aa8b48bd711b3758c014c0945e3` then completed all34/34
first-attempt hosted workflow runs successfully, including Linux
`Original Day8 process handoff (disposable Linux, no provider)` and the full
offline safety suite. Protected/manual production and paid jobs remained
skipped by design; no runtime evidence is inferred. Predecessor T168 19/19
remains historical evidence and is not combined with successor results.

This incident updates only the existing families: F007 covers the failing
diagnostic stage; F010 covers inability to reconcile the original runner
before its Day8 opportunity; F026 keeps the original cutoff and custody risk
visible. It is not a new paid acquisition, scientific observation or proof
of a missed draw. None of the six P0 or sixteen open P1 acceptances closes.
Original Dec1–3 clocks, the 32-unit ceiling, production main/relay pins and
the broad Phase6 pause remain unchanged.

F029 review in this continuation found the Amendment E label evaluator is a
pure candidate calculator, and signed POST review authenticates a review
decision but does not attest the underlying source facts. No protected
physical gate-out inspection/issuance adapter is present in the inspected
paths. The deployed native issuer remains censored-only; schedule revisions,
runway changes and ADS-B proxies remain ineligible substitutes. Without an
independently qualified same-operated-leg scheduled/actual source and its
rights/provenance contract, creating an adapter would invent evidence
semantics. The physical adapter remains an explicit engineering blocker under
F029, with no target or scientific-scope change. The successful successor CI
only verifies existing offline contracts and does not change this blocker.

### Nov29 exact owner-Shell read-only follow-up

The user-visible Replit Shell was available in this continuation. The
accessible workspace remained on clean `main` at
`f8054d43a76db5ca0c9217a2851017196ba165b0`, ahead1/behind4 from its configured
remote. Its expected Day8 custody root
`$HOME/.phase5b-day8-production-evidence/0f6d691ade52793c88b37b5217795c5bc7516da8`
was absent. Read-only `/proc` scans found zero matching original Day8 or
staged completion-runner processes. The audit module was run as a file from
the reviewed PR candidate, not imported from stdin; it returned the sanitized
stage-specific result
`HOLD_P5B_DAY8_ADOPTION_AUDIT_CUSTODY_ROOT_ENOENT_READ_ONLY`. This confirms
only the state visible in this Shell. It cannot reconcile whether the earlier
I171 attempt transitioned or exited elsewhere. No handoff was retried, no
process was signaled, and no lock or journal was changed.

A fresh Shell check at `2026-11-29T22:13:26.674Z` again found clean `main` at
`f8054d43a76db5ca0c9217a2851017196ba165b0`, the expected custody root absent
and zero matching original or staged runner processes. A bounded read-only
search of the same home through depth8 found no other directory with the
exact Day8 scope name and no `day8-validation.lock` (cache and node_modules
trees excluded). This narrows the search only within that owner home; it does
not prove the prior transition did not occur elsewhere. No journal contents
were read and no state was changed.

PR987 remains open/draft at exact head
`d7332342ff416e6f07d6adfb644d6038aa4838d6`, based on production main
`b7ca27f81d85525a0f473b25859748b5b68ab854`; relay remains pinned at
`4a061e1521c786d579dec1ccfa32ed0adec83a34`. Exact-head CI is 34/34 workflow
runs: 41 successful checks and 22 intentionally skipped protected/manual
checks, zero failed or unfinished. The code-bearing I171 repair is commit
`49c4eb7dc5788aa8b48bd711b3758c014c0945e3`; the current d733 head adds only
documentation. CI does not reconcile custody, establish production adoption,
or close a scientific requirement.

### Nov29 current F015/F041 schedule evidence

Read-only GitHub history inspection found the latest scheduled controller
heartbeat [46299099293](https://github.com/HKcode22/ReplitTranvr/actions/runs/46299099293)
completed successfully at19:07:31Z. No newer scheduled controller event was
visible through22:02Z. The scheduled read-only retention sentinel
[46314313295](https://github.com/HKcode22/ReplitTranvr/actions/runs/46314313295)
completed successfully at21:49:46Z. The scheduled rolling root
[46306731273](https://github.com/HKcode22/ReplitTranvr/actions/runs/46306731273)
was skipped at20:28:55Z under the existing pause. These observations do not
identify why controller events were absent, prove actual worker latency, or
establish a missed scientific draw. The workflow-dispatch full-retention child
[46314329525](https://github.com/HKcode22/ReplitTranvr/actions/runs/46314329525)
also completed at21:49Z; this later success does not erase the 19:49Z F015
deadline breach or establish continuous cadence. No workflow was dispatched
by this continuation. The 32-unit cap, original Dec1–3 windows and broad
Phase6 pause remain unchanged.

## Nov29 22:29Z — continued exact-head, Replit and reliability check

The existing Replit Shell remained accessible. A fresh read-only scan at
22:24:17.968Z again showed clean `main` at
`f8054d43a76db5ca0c9217a2851017196ba165b0`, the expected Day8 custody root
absent, and zero matching original/staged runner processes. The earlier
22:13Z bounded same-home search also found no exact Day8 scope directory or
`day8-validation.lock`. These observations still cannot reconcile whether
the ambiguous I171 operation transitioned elsewhere. No retry, signal, lock
or journal change, provider call, or database write occurred.

The local T167/T168 suites ran on this continuation: 62 tests total, 44
passed, zero failed, 18 Linux-only cases skipped on macOS. Exact PR987 head
`c9ff84e60fa88e97ec3ac438cfe6be557447760b` remained open/draft with 34/34
workflows complete (41 successful checks, 22 intentionally skipped, zero
failed); the dedicated Linux process suite ran in hosted CI. Base remains
production main `b7ca27f81d85525a0f473b25859748b5b68ab854`; relay remains
`4a061e1521c786d579dec1ccfa32ed0adec83a34`. No review or production release
was observed. The I171 code fix is engineering-ready for review, not deployed.

F029 source inspection reconfirmed issue #200 is still open and documents the
actual/estimated ambiguity in existing AeroDataBox time fields; the Oct30
source-semantics inquiry had no reply in the checked mailbox record. No
qualified source/rights/provenance contract or protected physical adapter is
available. Building a provider mapping from unverified fields would invent
physical evidence, so F029 remains blocked on that external contract; the
existing candidate evaluator still certifies no physical truth.

For F015, owner-dispatched full-retention run
[46317135967](https://github.com/HKcode22/ReplitTranvr/actions/runs/46317135967)
completed both expiry jobs successfully at22:19:26Z. This does not erase the
actual 19:49Z deadline breach or prove continuous cadence. For F041, scheduled
rolling root [46306731273](https://github.com/HKcode22/ReplitTranvr/actions/runs/46306731273)
at20:28:55Z had both jobs skipped with no steps under the existing broad
pause; no later controller or retention-sentinel schedule was visible as of
22:29Z. This is not attributed to a new code defect or a missed scientific
draw. No workflow was dispatched by this continuation.

All six P0 and sixteen open P1 scientific acceptances remain open. No new
provider request or spend occurred. Preserve the original Dec1–3 calendar,
32-unit ceiling, main/relay pins and broad Phase6 pause. The next paid action
remains conditional on the original window and fresh live guards; no evidence
is manufactured ahead of those windows.


## Nov29 22:58Z — F015/F041 reliability code and current boundary

### Original I171 custody remains unresolved

The accessible Replit Shell was checked read-only at 22:48:15.678Z: workspace `/home/runner/workspace`, clean `main` at `f8054d43a76db5ca0c9217a2851017196ba165b0`; expected Day8 private custody root and original lock absent; zero matching original/staged runner processes. The scan reported read-only, zero signals/provider calls/database writes. This is not a reconciliation of the earlier ambiguous handoff transition. No retry, signal, lock/journal change, branch switch or database/provider access occurred.

PR987 is open/draft at exact head `138d48dc24e22bb3c56cf4ae61f9766acd0bea91`, based on production main `b7ca27f81d85525a0f473b25859748b5b68ab854` ; 34/34 first-attempt workflow runs are successful. The stdin import guard and stage-specific sanitized holds remain candidate code, not Replit adoption or a production transition.

### F015 live retention state

The previously recorded19:49Z deadline breach remains historical. Relay-triggered exact-main full-retention child [46319905703](https://github.com/HKcode22/ReplitTranvr/actions/runs/46319905703) completed both `phase7-expiry` and `primary-fids-expiry` jobs successfully at 22:49Z. Current due/hard-due counters were zero with no provider calls or writes. That verifies the later clean state only; per-object due times and uninterrupted cadence remain unknown.

### F041 fallback engineering candidate

The main controller heartbeat workflow still uses its existing `07,37 * * * *` schedule. At22:58Z the most recent scheduled success was [46299099293](https://github.com/HKcode22/ReplitTranvr/actions/runs/46299099293) at19:07:31Z; the seven expected slots 19:37 through 22:37 were absent. This does not identify why those schedule events were absent or prove a scientific miss.

Relay PR #26 remains draft and production relay main remains `4a061e1521c786d579dec1ccfa32ed0adec83a34`. Candidate commit `642bcb2b804fb263bf95bc28304b45de43a80a06` adds I172/T169: dispatch the existing no-provider heartbeat only after a five-minute grace following a scheduled 07/37 UTC slot, first check active runs and then query same-slot run history to avoid duplicate dispatches on every relay pulse. History/read failures defer only this lane. Local relay offline suite: 64/64 passed. No GitHub Actions run was reported for the exact relay head by 22:58Z; the candidate is not deployed and does not alter the production route or target pin.

### F029 source and integration boundary

The exact source review found the existing Amendment E label evaluator remains pure and cannot authenticate a raw physical source. Existing BTS historical code retains separate scheduled and actual gate-departure fields, but the verified BTS source is a delayed monthly US-domestic reference; the current reference assessor emits wheels-off, not a same-cohort Phase6 gate-out label. Issue #200 remains open without authenticated source clarification. Such delayed linkage cannot be silently used to backfill the original PRE cutoff or extend identity/content retention. A protected source-specific adapter for the original cohort still lacks a qualified source/rights/provenance contract and lawful same-leg join. No scheduled revision or ADS-B proxy was promoted.

No paid request, DB write, scientific closure, schedule/calendar change or production pin change occurred. Keep original Dec1–3 windows,32-unit ceiling, current budget/STOP rules and broad Phase6 pause; paid testing remains restricted to those original windows and fresh live guards.

### Nov29 23:10Z — exact-head documentation CI correction

The first documentation continuation was pushed to existing draft PR987 at
`453bab742039cfe0a6329e2e19eceb378bc60585`. Exact-head CI run
[46321575715](https://github.com/HKcode22/ReplitTranvr/actions/runs/46321575715)
found two register-integrity failures: T169 used a relay-local relative path
instead of the validator's immutable exact-commit cross-repository link, and
the F041 closure-matrix implementation list omitted I172. The other completed
exact-head workflow checks in that run passed or were intentionally skipped;
the red fixed-metadata suite did not touch production. Both document mappings
are corrected in this working tree; the focused register suite passes 7/7 and
`git diff --check` passes. A new exact-head hosted run is required before this
correction can be considered CI-verified. The macOS local full-suite run is
not used as a CI result: three legacy tests require GNU `date -d` and therefore
fail under the local BSD `date`; Linux hosted results remain authoritative.

No PR was merged and no deployment, Replit mutation, paid request or database
write occurred during this correction. The F041 candidate remains relay PR #26
only and the F029 source boundary remains unresolved; all six P0 and sixteen
P1 remain open. Preserve the production main/relay pins, original Dec1–3
calendar, 32-unit ceiling and broad Phase6 pause.


## Nov29 23:19Z — candidate validation and schedule-boundary evidence

PR987 exact head 8fcf081a00f150e419a965ce064467eadbeb24ae, based on production
main b7ca27f81d85525a0f473b25859748b5b68ab854, completed all34/34 hosted
workflow runs successfully. Paid/protected owner-only jobs remained skipped by
design. The PR remains draft; this is code and checkpoint validation, not a
merge or deployment. The earlier register-integrity red run and correction are
retained above.

F041 remains open. The latest scheduled main controller heartbeat is still
[46299099293](https://github.com/HKcode22/ReplitTranvr/actions/runs/46299099293)
at19:07:31Z. Expected scheduled slots19:37,20:07,20:37,21:07,21:37,22:07,22:37
and23:07Z are absent; this verifies eight missing schedule events, not their
platform cause or a scientific miss. Candidate relay PR #26 exact head
2b9f69856fc16f903a27ae4b9303cf05562b3f7b now includes an offline-only
candidate-ref validation path and regression proving all production-forward
jobs remain main-only. Local full relay suite passed75/75. Candidate workflow
[46322556704](https://github.com/HKcode22/TravnrClockRelay/actions/runs/46322556704)
ran on the draft branch at23:18Z: offline-tests succeeded, while independent
pulse, target forward, isolated-controller forward and independent-wake jobs
were skipped. The candidate remains undeployed; production relay pin remains
4a061e1521c786d579dec1ccfa32ed0adec83a34.

F015 run-history review strengthens the observed reliability boundary. Native
primary-FIDS schedule run [46290641641](https://github.com/HKcode22/ReplitTranvr/actions/runs/46290641641)
completed at17:37:31Z; no native schedule event appears from19:00–20:30Z.
Full-retention dispatch [46301671910](https://github.com/HKcode22/ReplitTranvr/actions/runs/46301671910)
completed at19:34:39Z with zero due items. At19:49:27Z, run
[46303031155](https://github.com/HKcode22/ReplitTranvr/actions/runs/46303031155)
started its worker three seconds later, observed204 due packets and one due
index, committed two independently verified batches of128 and76, preserved
all4 claims, and finished with zero due counters. It still exited2 because
the deadline had already been observed. The next dispatch
[46304418020](https://github.com/HKcode22/ReplitTranvr/actions/runs/46304418020)
completed at20:04:33Z. This rules out a long runner-start delay on that attempt
and confirms the program preserved the deadline incident rather than turning
late cleanup into success. Exact per-object due timestamps are not in the
preserved sanitized receipt, so the missing native schedule events are a
plausible reliability contributor but not a proven item-level cause. Do not
weaken the guard or erase the incident.

F029 remains externally blocked: issue #200 is open and last updated Nov15;
no authenticated same-leg source/rights/provenance response appeared. No
physical-source adapter can safely turn delayed BTS historical linkage or
conditional schedule revisions into original-cohort physical truth.

No paid request, database write, production dispatch, calendar change or pin
change occurred. Keep the original Dec1–3 windows,32-unit maximum, live
budget/STOP/rights/retention/split guards and broad Phase6 pause. All six P0
and sixteen P1 acceptances remain open.

## Nov29 23:28Z — corrected audit readback and retention recurrence

The I171/Candidate read-only audit module was fetched from PR987 head
`b84cafb1f4ffe5986ac8c60dd7276f8dd1ef49aa` by its verified Git blob and run
directly in the existing Replit Shell. It correctly returned
`HOLD_P5B_DAY8_ADOPTION_AUDIT_CUSTODY_ROOT_ENOENT_READ_ONLY`; this is the
stage-specific result for the missing private custody root, not evidence that
the ambiguous handoff succeeded or failed. A separate fresh Shell census at
`2026-11-29T23:27:45.029Z` confirmed clean `main` at
`f8054d43a76db5ca0c9217a2851017196ba165b0`, root and original lock absent,
and zero matching original/staged runner processes. The census read no lock or
journal bytes because the root is absent. No retry, signal, lock/journal
mutation, branch switch, provider call or database write occurred. I171 remains
unadopted and its transition outcome unreconciled; F007/F010/F026 remain open.

The corrected-entrypoint regression executed actual stdin import with
`node --input-type=module -`; the focused audit suite passed 38, failed 0,
with three Linux `/proc`/process cases skipped on macOS. PR987 exact head
`b84cafb1f4ffe5986ac8c60dd7276f8dd1ef49aa` then completed all34 expected
first-attempt workflow runs successfully; protected/paid jobs stayed skipped.
The PR remains draft and unmerged.

F015: scheduled exact-main retention run
[46322863048](https://github.com/HKcode22/ReplitTranvr/actions/runs/46322863048)
was created at23:21:20Z and both jobs succeeded. FIDS before/after readbacks
showed zero due packets, indexes and heads; all4 claims remained; zero object
deletions, provider calls and possible database writes. Phase7 readbacks showed
zero live/due links, bundles or fragments and zero deletions. This fresh read
does not clear the separately recorded 19:49 deadline breach or prove cadence.

F041: exact scheduled-heartbeat history still ended at
[46299099293](https://github.com/HKcode22/ReplitTranvr/actions/runs/46299099293)
at19:07:31Z; the eight `07/37` slots through23:07Z are absent. At23:27Z,
23:37Z had not yet become due. Relay PR #26 remains draft at
`2b9f69856fc16f903a27ae4b9303cf05562b3f7b`; its candidate offline run
`46322556704` succeeded while all four production-forward jobs were skipped.
Its75/75 local suite and candidate workflow establish engineering validation
only; neither candidate route is deployed.

F029: current official AeroDataBox RapidAPI OpenAPI v1.15.4.0 defines
`scheduledTime`, `revisedTime`, `predictedTime` and `runwayTime` in
`FlightAirportMovementContract`, but no `actualTime` field. Its `revisedTime`
description permits estimated time and says the value may refer to gate or
runway absent a distinct runway time. This API shape cannot prove authentic
same-leg actual gate-out. No provider rights/provenance clarification or
qualified source contract was found; do not implement a mapping that invents
physical truth. Issue #200 remains open.

These updates add no F/I/C/T identifier and close no P0 or P1 acceptance.
Production main `b7ca27f81d85525a0f473b25859748b5b68ab854`, relay main
`4a061e1521c786d579dec1ccfa32ed0adec83a34`, the Dec1–3 calendar, 32-unit
ceiling and broad Phase6 pause remain unchanged.


## Nov29 23:43Z — schedule boundary and exact regression readback

A fresh schedule-history read at23:43Z still shows heartbeat run
[46299099293](https://github.com/HKcode22/ReplitTranvr/actions/runs/46299099293)
at19:07:31Z as the latest native controller event. All nine expected07/37
slots from19:37 through23:37Z are absent. The primary FIDS schedule likewise
has no new23:37Z event; its most recent native scheduled run is the clean
23:21Z run [46322863048](https://github.com/HKcode22/ReplitTranvr/actions/runs/46322863048),
which read zero due packets/indexes/heads and preserved four claims. The missing
23:37 schedule rows do not establish a new due-object breach, runner cause, or
scientific loss. No manual or replacement dispatch was initiated.

Hosted exact-head owner-audit regressions ran on Linux in PR987 run
[46323831922](https://github.com/HKcode22/ReplitTranvr/actions/runs/46323831922):
the disposable original-process suite passed21/21 with no skips; the actual
lock/journal byte-preservation case and stdin-import direct-entry case passed.
All34/34 expected workflows on PR987 head
`9860994c6ebcd513c2f88b058cf0c6c3ecffd942` passed. F029's existing provider
physical-time guards also passed locally: three focused Vitest files,62/62
tests. Those tests preserve censoring and do not supply the missing source
contract or certify physical evidence.

The main and relay pins, broad Phase6 pause, original Dec1–3 calendar and
32-unit ceiling remain unchanged. All six P0 and16 P1 acceptances remain open.

## Nov30 00:01Z continuation — I173/T156 child-diagnostic hardening and schedule check

The exact PR987 checkout was safely fast-forwarded from `9184d39e` to its
verified remote head `b75f1a3e`; the separate untracked owner launch helper
was preserved. That helper remains pinned to the old `9184d39e` runner bytes
and was inspected only as text; it was not launched or edited. The original
Day8 handoff result is still ambiguous. The earlier direct-file owner audit
returned `HOLD_P5B_DAY8_ADOPTION_AUDIT_CUSTODY_ROOT_ENOENT_READ_ONLY`; at
23:27:45Z the accessible Shell census found no expected custody root/lock and
no matching original/staged runner. This does not establish where the I171
handoff transitioned. No retry, signal, lock/journal mutation, branch switch,
paid call or database write occurred.

I173/T156 hardens `completionSafeChildDiagnostics`: only exact structured
pause/cutover lines with enumerated stage and reason values plus bounded
fields are displayable. Arbitrary `HOLD_`, `P5B_` and `PHASE5B_` prefixed
child text is suppressed; the parent retains its fixed stage-specific
`STEP_*_FAILED_NO_AUTOMATIC_RETRY` hold. Candidate code commit
`125433d27bd30ad95dfca705181587d3039eee7f` changes the runner and bootstrap
regressions only. The bootstrap suite passed12/12 after the final sentinel
cases; the integrated completion suite passed202/202; the combined Day8
adoption/handoff suites passed44 with18 Linux-only process tests skipped on
macOS. Register/T116 crosswalk plus progress tests then passed10/10; syntax and
`git diff --check` passed. Exact hosted CI for this new
commit is pending; the preceding remote head's34/34 success does not validate
these new bytes. The sanitizer change does not establish a production
disclosure, fix Replit custody, or close any scientific requirement.

F041: the expected native primary-FIDS scheduled slot at23:52Z had no run row
by23:57Z, after the five-minute observation grace. Latest visible scheduled
FIDS run remains [46322863048](https://github.com/HKcode22/ReplitTranvr/actions/runs/46322863048)
at23:21:20Z, whose exact-main retention jobs succeeded. The absent slot does
not establish a new due-object breach, worker cause or scientific loss; no
manual/replacement dispatch was issued. The controller heartbeat remains at
its previously recorded19:07Z event with absent expected07/37 slots through
23:37Z. F015's historical19:49Z deadline breach remains unchanged by later
clean retention readbacks.

F029 remains blocked on the authenticated same-leg physical source and
rights/provenance contract described above. No source mapping or physical
adapter was invented. PR987 is still based on main
`b7ca27f81d85525a0f473b25859748b5b68ab854`; relay main remains
`4a061e1521c786d579dec1ccfa32ed0adec83a34`. Original Dec1–3 windows,
32-unit ceiling, budget/STOP/identity/rights/retention/split rules and broad
Phase6 pause remain unchanged. All six P0 and16 P1 acceptances remain open;
no paid request or production change was made in this continuation.

## Nov30 00:10Z — I173 exact-head CI result

PR987 is open and draft at exact head
`98b050e913c0a532c175a3c00c1679e4ce4aad98`, based on production main
`b7ca27f81d85525a0f473b25859748b5b68ab854`. All34 expected pull-request
workflow runs completed successfully on their first attempt at that exact
head; no failures or unfinished workflows remained. The final long-running
jobs included [V3.9 Offline Safety run46326649821](https://github.com/HKcode22/ReplitTranvr/actions/runs/46326649821)
and [Phase5B source diagnostics run46326650107](https://github.com/HKcode22/ReplitTranvr/actions/runs/46326650107),
both successful, alongside the protected disposable-PG16 and no-provider
checks. The relevant live/protected production-forward steps remained skipped
by their guards; CI does not establish deployment, paid evidence or scientific
acceptance. The checkpoint/register update records this result under the
existing I173/T156 and F007 entries. Main and relay pins, the broad pause,
original windows, scope and 32-unit ceiling are unchanged.

## Nov30 00:12Z — F041 scheduled heartbeat observation

After the five-minute grace, no scheduled run appeared for the expected
00:07Z controller slot. Its latest native scheduled success is still
[46299099293](https://github.com/HKcode22/ReplitTranvr/actions/runs/46299099293)
at19:07:31Z. This is another missed cadence observation under existing F041;
it does not identify a worker cause, prove a new due-object breach or
establish scientific loss. No manual/replacement workflow dispatch was
issued. The candidate relay no-provider fallback remains undeployed and the
main/relay pins are unchanged.

The current code head `98b050e913c0a532c175a3c00c1679e4ce4aad98` remains
34/34 first-attempt workflow successes; I173/T156 local regressions and the
register/T116 crosswalk were rechecked after the register update. PR987
remains draft/unmerged. All six P0 and16 P1 acceptances remain open; original
Dec1–3 study windows, budget/STOP/rights/retention/split rules,32-unit cap
and broad Phase6 pause remain in force.

## Nov30 00:47Z — F029 typed promotion barrier and F041/F015 candidate review

Code commit `9116e4a920fb647814c822a18f3e3b57b3cc467c` adds a discriminated
provider-timestamp mapping type: an `actual_*` target must be marked verified
and carry source-contract, rights, actual-only, same-operated-leg and
availability-clock qualification. Current AeroDataBox runway values remain
`reported_*`, and the snapshot actual fields remain null. Local TypeScript,
the focused timestamp suite (8/8), targeted ESLint and `git diff --check`
passed. This is a candidate type-level promotion barrier, not a protected
physical adapter or source proof; F029 remains open pending the qualified
source contract and real same-leg evidence. Exact hosted CI for this successor
is pending.

The exact Replit I171 result remains `HOLD_P5B_DAY8_HANDOFF_UNCERTAIN_KEEP_ORIGINAL_CUSTODY_NO_RETRY`; the corrected read-only audit had already returned the stage-specific custody-root HOLD in the owner environment. Local Day8 regression tests on the prior candidate passed44 with18 Linux-only cases skipped on macOS, including stdin import and sanitized HOLD coverage. These tests do not reconcile the original transition or prove the successor is running. No further Replit census, handoff retry, process signal, lock/journal action, provider call or database write was made.

F041 review of relay PR #26 found its head `2b9f69856fc16f903a27ae4b9303cf05562b3f7b` based on `c5a8763f`, 15 commits behind current relay main `4a061e1521c786d579dec1ccfa32ed0adec83a34`, 22 ahead, and GitHub reports conflicts. The shared independent wake has eight dispatch routes, including SOURCE_POST, PRE enrollment, T24 and early draw; only the controller-heartbeat lane has the 07/37 UTC five-minute-grace and same-slot dedupe. The relay makes no direct provider/database calls, but downstream routes rely on their own live admission guards. The candidate has no retention lane, so it does not address F015. It remains draft and undeployed; no relay pin changed.

F015 run `46303031155` remains an actual deadline incident: the primary cleanup observed overdue objects, cleared them and exited with the deadline failure preserved. Later clear readbacks do not identify why the original deadline was missed or establish a permanent reliability repair. No cause or scientific loss is inferred.

The diagnostic incident remains under existing F007/F010/F026; all six P0 and16 P1 acceptances remain open. Production main `b7ca27f81d85525a0f473b25859748b5b68ab854`, relay main `4a061e1521c786d579dec1ccfa32ed0adec83a34`, original Dec1–3 calendar, broad Phase6 pause and32-unit cap are unchanged. No paid request, production deployment or scientific closure is claimed.

## Nov30 00:52Z — relay candidate compared with production main

Direct byte comparison of `isolated/independent-wake.mjs` at relay main
`4a061e1521c786d579dec1ccfa32ed0adec83a34` and PR #26 head
`2b9f69856fc16f903a27ae4b9303cf05562b3f7b` corrects the preceding scope
summary: the seven non-heartbeat lanes already exist on production main; they
are not newly introduced by this candidate. The candidate adds heartbeat but
also replaces main's two-at-a-time route dispatch with sequential iteration.
Under slow reads or dispatches the shared 120-second deadline may defer later
lanes. Main's test suite explicitly protects paired-route concurrency. This
is a source-level candidate regression risk, not proof of a production miss.
Porting or merging the candidate requires preserving main's route behavior and
tests, and independent cutover review; no production relay change occurred.
The prior handoff remains ambiguous and no retry is authorized by missing
local custody.

## Nov30 00:56Z — narrow heartbeat fallback candidate on relay main

Relay draft [PR #33](https://github.com/HKcode22/TravnrClockRelay/pull/33),
head `f8ee141`, ports the I172 heartbeat fallback directly onto relay main
`4a061e1521c786d579dec1ccfa32ed0adec83a34` while retaining the existing
two-at-a-time dispatch loop and seven existing lanes. A test on the main
baseline first failed because no heartbeat route existed. The candidate passed
10 focused wake tests and 310 local relay tests, zero failed, including
existing paired-lane concurrency and slot/grace, duplicate and history-outage
cases. Hosted CI, independent review, coordinated pin cutover and actual
heartbeat evidence remain outstanding. This is not a retention fix, paid
request, scientific closure or production deployment. The draft does not
resolve the uncertain I171 handoff.

## Nov30 00:55Z — exact narrow relay CI and pre-dispatch slot guard

Relay PR #33 advanced to exact head
`3faa9a5757fb66f5d569217a14102b30546b74bd`. A new regression reproduced a
late-dispatch boundary: a wake admitted during one 07/37 heartbeat slot could
reach the heartbeat lane after that original slot expired. The candidate now
rechecks the slot immediately before dispatch and defers on drift, while
retaining relay main's two-at-a-time behavior. Local relay tests passed
311/311. Exact-head pull-request run
[46331580752](https://github.com/HKcode22/TravnrClockRelay/actions/runs/46331580752)
passed its offline job on attempt 1 with 212/212 tests; all three live-forward
jobs were skipped. This is exact candidate engineering evidence only. Relay
main remains `4a061e1521c786d579dec1ccfa32ed0adec83a34`; independent review,
coordinated pin cutover and actual production heartbeat evidence remain
pending. No provider call, database write, paid request, retention repair,
owner-handoff reconciliation or scientific closure is inferred.

## Nov30 00:58Z — independent owner workspace and release check

An authenticated Chrome session opened the existing ReplitTranvr workspace and
ran one read-only Shell command. The Shell reported `/home/runner/workspace`,
clean `main...origin/main [ahead 1, behind 4]`, no
`.phase5b-day8-production-evidence` directory under the accessible home, and
no matching Day8 completion or handoff process in its process listing. This
corroborates the earlier accessible-environment HOLD; it cannot determine
whether the ambiguous I171 transition occurred in another owner environment.
No process signal, lock/journal change, checkout mutation, provider call or
database operation occurred. The existing local ahead commit was preserved.

GitHub readback found PR #987 draft/unmerged at
`3c0419454767b53de5d5a953dc30e59e9b6014a9`; its source-diagnostics and
offline-safety workflows were still running at this readback, so exact-head
34/34 is not claimed. Production science main remains
`b7ca27f81d85525a0f473b25859748b5b68ab854`. Relay PR #33 remains draft
at `3faa9a5757fb66f5d569217a14102b30546b74bd`, with relay main
`4a061e1521c786d579dec1ccfa32ed0adec83a34`. Neither candidate is a
verified production deployment. The six P0 and sixteen highlighted P1
scientific acceptances remain open; the original Dec1–3 windows, 32-unit cap
and broad Phase6 pause remain in force.


## Nov30 01:19Z — exact relay #33 production wake and Day8 compatibility candidate

Relay PR #33 merged as `f66fc6294c16f86fb14aa2f202535992c3701373` at 01:00:24Z, parents `4a061e1521c786d579dec1ccfa32ed0adec83a34` and `3faa9a5757fb66f5d569217a14102b30546b74bd`, exact reviewed tree 0fa6e03d20a3ebb5776e8d87abda433a0c57f0d0. Exact candidate CI [46331580752](https://github.com/HKcode22/TravnrClockRelay/actions/runs/46331580752) passed. Actual rolling wake [46333046531](https://github.com/HKcode22/TravnrClockRelay/actions/runs/46333046531/job/141567045048) checked out the new executable and reported the matching approved executable pin and unchanged target b7ca27f8. Its next wake [46334080752](https://github.com/HKcode22/TravnrClockRelay/actions/runs/46334080752/job/141570273055) at 01:18Z acknowledged controller heartbeat run [46334116901](https://github.com/HKcode22/ReplitTranvr/actions/runs/46334116901) on unchanged target main. Actual heartbeat job 141570390985 succeeded in its read-only history check but emitted AUTONOMOUS_GITHUB_CONTROLLERS_NEED_ATTENTION_NO_GO; this is positive fallback transport/execution evidence, not complete controller health, restored native cadence or scientific closure. The relay reported zero direct provider/DB calls and no paid authority. Retention [46332663378](https://github.com/HKcode22/ReplitTranvr/actions/runs/46332663378) independently observed zero primary/private/Phase7 due objects at 01:05Z, four claims retained, no deletions or provider calls; historical F015 deadline breach remains.

Current source inspection found Day8 adoption and the completion GET-only release verifier still require #32 as live relay, blocking the newly deployed #33. The compatibility candidate keeps the original #32 immutable merge/CI proof, accepts only exact #33 merge/parents/tree and first-attempt CI for the read-only verifier, then verifies current repo/environment pins and pause/retention through the unchanged immutable pause helper. Historical #32 mutation modes and Day5 receipt identity remain unchanged. Day8 adoption and initial/final pause receipts require the new exact relay pin; extend existing I170/T167 and I172/T169 coverage rather than renumbering or closing any F. Added actual shell positive/negative successor fixtures, stale receipt and old executable pin/override refusals. Hosted exact candidate CI is required; no local execution or success claim by this connector session. No production mutation, new dispatch, paid request, owner handoff retry or replacement custody performed. The other owner environment and ambiguous I171 transition remain unresolved; no browser control available in this session. All six P0 and sixteen P1 remain open. Original Dec1–3 calendar, broad pause,32-unit cap unchanged.


## Nov30 01:27Z — actual owner relay verification and earlier paid-test clarification

Owner-supplied actual Replit readback at 2026-11-30T01:27:10.886Z (Nov29 17:27 Pacific): exact candidate 0a8fc20d8979d63ef82e81a29fba61df68ad0957 passed all34 first-attempt PR workflows. The actual GET-only #986 verifier returned EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY for main b7ca27f81d85525a0f473b25859748b5b68ab854 and relay f66fc6294c16f86fb14aa2f202535992c3701373, protected overrides and runtime/retention pins true, QUIESCENT, zero variable writes/dispatches/provider calls/DB writes, paid GO false. Live Day8 T24/T6/T90 each WAIT_ORIGINAL_EARLY_DRAW, zero draw and prepared rows, no eligible dispatch. Private root/lock/intent absent in accessible environment, prior handoff not reconciled, successor not started. Original actor run 46258965012 is known separately; do not manufacture a journal or infer fresh actor readiness.

The owner explicitly seeks a small genuine paid validation before broad restart. Existing original Day6/Day7 clocks are still prospective at this observation; Day6 is earliest T24 Nov30 19:45Z, T6 Dec1 13:45Z, T90 Dec1 18:15Z. Day7 follows four hours later. They are not off-study test manifests, and no new paid scope, preparation authority or independent review is inferred. Exact SHA256 day6 3dc1c0ad87a94736da7740a7b24cc13d76a009695e826c79ac5b87272e83a726; day7 2de31ff014ab83661b37112c03674b31b5dac728b0531f30c6521eeab29903fd. I169/T166 extension implements read-only original first-window census for these days using exact commissioned manifest/calendar and existing owner transaction, refusing routing and dispatch even with four pristine rows. Also corrects absent draw/preparation after immutable prearm close from misleading WAIT to terminal missed/no-backfill with reason. Tests added for exact bytes/clocks, wrong calendar, consumed query, forbidden effects and boundary; no local execution claimed. Fresh owner ledger/readiness required; no new paid request, DB mutation, deployment or scientific closure. No blind Day8 handoff replay. Off-study test requires separate prospective scope/budget/rights/independent approval through existing path, not an invented fixture or new parallel queue. Goal updated without altering frozen study.


## Nov29 controlling indefinite pause, accepted physical limitation, and peer repair

Owner postpones ordinary Phase6 indefinitely until actionable preservation risks are repaired and genuine bounded validation supports separate resumption. Dec1 review is informational only; no date-triggered restart or unverified Day6/7/8 pilot. Earlier bounded validation permission is not broadened; the original single 32-unit ceiling, signed scope/clocks, budget, STOP, retention, source rights and no-replay rules stay. Do not reopen settled physical-source semantics: F029 remains an explicitly known external observability limitation, not an actionable blocker to lawful PRE/Packet B/conditional schedule-revision settlement. V0116 already separates the conditional endpoint from physical labels; actual gate-out remains censored/unknown, numerical physical acceptance remains unproved, no target relabeling or new physical adapter required for conditional recovery. Revisit only on genuinely new qualified source evidence. No independent science acceptance or F029 closure inferred; existing binary risk/closure counts unchanged.

Owner supplied actual read-only 2026-11-30T01:39:55.629Z calendar census: all three horizons of Days5–8 have NO_PREPARED_ROWS_OBSERVED_NOT_ZERO_YIELD (null actual counts), no linked PRE, leakage not assessable; budget 01:39:57.108Z:36,740 planned,696 irreversible FIDS reservations,0 other,4,532 elapsed unreserved,31,512 current/future unreserved upper bound,49,468 ceiling,1,000 protected floor,zero mismatches. No new calls or writes, provider billing unverified, paidGo false. Exact predecessor f81a7ef493d4c01d4e5aee8a0016594f8c555965 independently verified 34/34 completed successful hosted workflows; production main b7ca27f8 and relay f66fc629 unchanged.

I168/T165 (F042/F010, S006) source inspection identified a deterministic orchestration defect: one expired published but unsubmitted original POST aborted the whole pass before still-valid independent peers could be observed/admitted. Candidate now accounts for missed admissions only after the existing strict local journal check and exact-main complete workflow-history check (matching remote title without local ACK or invalid history still holds). It does not replay the expired route, claim no provider billing, or promote missingness to a zero label. Counts missedOriginalPostCount separately from acknowledged/terminal/verified execution; permits only other already-authorized original windows through unchanged guards. All-terminal accounting requires executed terminal plus missed published denominator and no due/pending scopes. Tests cover all missed, mixed due/missed, original remote ambiguity, read-only audit and malformed counts; hosted exact candidate CI pending; no production occurrence claimed.


## Nov29 continuation — prompt independent settlement evidence and actual backstop readback

I166/T163 and I157/T154 (F026/F042/F010): source inspection identified a deterministic owner orchestration gap. The progress watermark used verified workflow counts even if the independent owner DB observation did not verify those exact live bundles, suppressing another prompt read until unrelated final work. New owner readback reports liveUnverifiedExecutedGroups separately from independentlyVerifiedGroups and rejects executionVerified without original positive paid run ID. Existing exact read-only mapping, current rights/expiry and zero effects are retained. At most one immediate follow-up for still-live unverified settlement before optional publication/final source wait, then retain the actual result; no paid re-execution, expired-link restoration or polling loop. Explicitly validate new counts, effects and expiry. Historical receipt compatibility carries no new proof. Regression fixtures include actual read-only SQL mock with missing bundle under live original mapping, absent paid run identity, bounded successful and unsuccessful follow-up, expired mapping and invalid counts/effects. No live occurrence of this specific source defect is claimed; hosted candidate CI required.

Observed actual native heartbeat [46335671336](https://github.com/HKcode22/ReplitTranvr/actions/runs/46335671336) at 01:34Z: read-only step emitted NEED_ATTENTION_NO_GO and exited2, identified primary native schedule stale and backstop child pending, while explicit paid/preparation pause was reported correctly. Subsequent exact same main full backstop [46335686416](https://github.com/HKcode22/ReplitTranvr/actions/runs/46335686416) succeeded both jobs; actual 01:34:58Z Phase7 links/bundles/fragments zero due and 01:35:03Z primary originals/private packets/indexes/heads zero due, all4 claims retained, zero provider calls/deletions/DB writes possible. This is a later readback, not proof of uninterrupted deadline compliance or native schedule recovery. F015/F041 remain open. Latest predecessor c5cb23e5278929e7c4b003f8fd64abdff0abd17a exact CI 32/34 completed successful,2 running,0 failed at observation. No new production deployment, launch, paid request, owner database mutation or scientific closure. Indefinite broad pause and known physical-label limitation unchanged.


## Nov29 continuation — partial original SOURCE evidence and exact CI correction

Exact predecessor c5cb23e5278929e7c4b003f8fd64abdff0abd17a completed all34 first-attempt PR workflows successfully. e8d26093f9440fb37ea984a62bab2c1a01580955 completed33/34, failed [source diagnostics 46337098360](https://github.com/HKcode22/ReplitTranvr/actions/runs/46337098360), fixed-metadata job141579840361: T154/T163 prose was appended to their C-reference column. Correct those fields, preserve all permanent IDs and move prose to the test-description column; do not weaken register assertions. The exact successor needs full hosted CI, especially the later owner/bootstrap test steps that the failed job did not reach. Production main b7ca27f8 and relay f66fc629 unchanged; no provider request, DB mutation, new dispatch, deployment or science closure.

November29 continuation: the original bounded SOURCE helper already records a durable four-query intent before submission. Source inspection found the parent discarded the opportunity to observe legitimately admitted peers when an acknowledgement was uncertain or a prior intent matched fewer than four runs. I169/T166 now separates individually exact original-run identities (excluding duplicate-title, wrong-head/actor/attempt/clock matches) from the unresolved four-query denominator. With the same retained intent, allow only read-only reconciliation; observe attributable originals and independently read the exact prepared window through its original last cutoff plus five minutes, bounded to 301 observations, preserving dated receipts. No later admission, fresh SOURCE/POST, replay, new journal, inference of unattempted queries, or scientific closure. No matched identity or missing prepared evidence gives an immediate retained HOLD. Existing rights, clock, STOP and runtime checks are unchanged. Added positive partial identity/peer readback and duplicate/drift/missing/invalid-scope regression fixtures. This is a source-inspection repair, not proof that the ambiguous earlier handoff transitioned, or an actual paid production observation.


## Nov29 continuation — actual budget-identity acceptance and test fixture correction

Narrow identity-domain correction: Nov24 executable SHA vs immutable policy anchor mismatch before paid step; I010 subsequently observed timely originals after the cutover. Nov28 owner budget audit confused the stage-artifact digest with the commissioned manifest; I151 corrected that identity while preserving singleton, calendar, caps and acknowledged read-only rollback. [Exact #986 PG16 regression](https://github.com/HKcode22/ReplitTranvr/actions/runs/46191961589/job/141124561786) passed, including the production-default commissioned manifest and wrong-identity refusals; #986 merged as b7ca27f81d85525a0f473b25859748b5b68ab854. Budget reader Git blob f58688659cb449a5708a3bd38717ca7607a97a44 is identical on deployed main and candidate. Owner-supplied exact-blob Replit readback at 2026-11-30T01:39:57.108Z returned REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO: 36740 planned,696 irreversible FIDS reserved,0 other,4532 elapsed unreserved,31512 current/future unreserved upper bound,49468 ceiling,1000 floor,0 mismatches; no provider calls or DB writes. The reader defaults require exact commissioned manifest/calendar and acknowledged read-only rollback before returning. Close F014 only for this deployed identity mismatch and actual corrected ledger-read acceptance; no provider billing, future quota, original-window eligibility, paid GO or scientific closure is inferred.

Exact 0daaebb2703810a9829de25649fe804b497b91ea source diagnostics [46338269973](https://github.com/HKcode22/ReplitTranvr/actions/runs/46338269973/job/141583568153): permanent register test and preceding checks passed; bounded owner/bootstrap step executed 666 tests, 665 passed, one T163 assertion threw TypeError because the shared calls array also contains API entries without name. The earlier partial SOURCE cases passed. Fix the fixture lookup to tolerate unnamed API entries; preserve the asserted DB_AND_GH scope and all implementation guards. No worker-code change is required by this CI failure. Exact successor still requires full CI. Native heartbeat [46337064189](https://github.com/HKcode22/ReplitTranvr/actions/runs/46337064189) succeeded as a workflow but reported NEED_ATTENTION_NO_GO; actual independent full retention [46337187275](https://github.com/HKcode22/ReplitTranvr/actions/runs/46337187275) both jobs successful, 01:50:32Z Phase7 zero due links/bundles/fragments and 01:50:35Z primary/private zero live/due, four claims, no provider calls/deletions/writes possible. No proof of uninterrupted retention or paid recovery.

Narrow operational F014 closed, no science closure. Current 23/59 closed and 36 open, all 6 P0 and 16 P1 remain open. Exact successor CI pending. Existing owner custody and adoption are unresolved; no new production mutation or spend. Broad pause indefinite.


## Nov29 continuation — exact predecessor CI and terminal original POST peer preservation

Exact predecessor `3247e1d2da66be4ad8ce78c84da0278cbadb0ab4` completed all34/34 first-attempt pull-request workflows successfully at 2026-11-30T02:12:04Z. Its tree and GitHub's tested merge 5e4b30ed54d97ec95961de3c927a699b15753d35 match at c4b6e9862b7cf66394b9a319928912616e43b69a, with exact parents production b7ca27f8 and reviewed candidate. [Source diagnostics 46338734015/job 141585070791](https://github.com/HKcode22/ReplitTranvr/actions/runs/46338734015/job/141585070791) passed all666 owner/bootstrap tests and21 Linux handoff cases; full offline 4796 passed/274 skipped, retiming14/14, schedule producer/settlement106/106, native identity/SOURCE207/207. [Independent safety 46338734114/job 141585072155](https://github.com/HKcode22/ReplitTranvr/actions/runs/46338734114/job/141585072155) 4814 passed/256 skipped; overlapping suites are not additive. Production main b7ca27f8 and relay f66fc629 were unchanged at the prior audit.

Source inspection identified an I168/T165 gap under F010/F026/F042: a known exact terminal original POST non-success in normal inspection/dispatch previously aborted the consolidated runner before its independent settlement reader could inspect admitted peers. Reuse the existing bounded original-custody reconciliation for explicit failure/timed_out/cancelled only; retain the original failure, stop all new paid/publication admissions, and allow only exact same-identity read-only observation within original bounds. The child marker must match the exact scoped helper/mode/exit; unknown ACK, malformed conclusion and arbitrary stderr do not authorize this recovery. Require stable original identities, actual terminal non-success, scoped readback, no provider/database mutations or dispatches. Existing T24 hold recovery retains its prior scope and no-replay behavior. Added fixtures for admitted peer success plus failure, malformed conclusion, initial/loop/dispatch holds, ambiguous failure, fabricated all-success and identity drift. No local test execution claimed; exact successor hosted CI pending. This is a code-level repair, not observed production recurrence or demonstrated science.

Prior actual independent full retention [46346339880](https://github.com/HKcode22/ReplitTranvr/actions/runs/46346339880) passed both jobs: 03:19:49.520Z Phase7 zero due links/bundles/fragments; 03:19:51.432Z primary zero live/due; 03:19:51.617995Z private zero due packets/indexes/heads, four claims retained, zero provider calls or deletions. [Heartbeat 46346258254](https://github.com/HKcode22/ReplitTranvr/actions/runs/46346258254) reported NEED_ATTENTION_NO_GO and native cadence stale; paid parents explicitly paused. Bounded actual main dispatch history 02:00–03:25Z: 57 runs, eight preparation skips, no SOURCE child, paid POST or new protected commissioning, no failures in that slice. No provider billing or continuous retention guarantee inferred. Earlier owner handoff remains ambiguous, no direct Replit owner access or Replit Agent usage. No new paid calls, database mutations, deployment or closures by this repair. 23/59 closed narrowly,36 open; six P0 and16 P1 remain open. Broad Phase6 paused, original 32-unit cap, no replay, exact scope and owner custody prerequisites unchanged.


## Owner custody-unavailable result — remote prewindow fencing candidate

Actual owner Shell returned `HOLD_ORIGINAL_CUSTODY_UNAVAILABLE_NO_REPLAY` for the original Day8 evidence directory. Do not recreate that directory, repeat the ambiguous handoff, signal an unverified process or infer termination. Original parent remains paused and existing paid authorization and original clocks remain unchanged.

I171/T168 alternative: the reviewed original runner rechecks its exact main and pause posture immediately before prospective dispatch; its preparation/admission helpers require the original calendar. A coordinated #987 merge before the next possible original admission, with fresh independent PG/GH evidence and exact pin/retention convergence, can fence that old executable generation. The candidate admits only the original safe intervals [2026-11-29 20:05Z, 2026-11-30 08:10Z) or [2026-11-30 22:25Z, 2026-12-01 15:50Z). Require exact PG16 owner read-only manifest/calendar and zero Days5–8 prepared/source-attempt/prearm/original/index/packet counts, zero other REST reservations and unresolved STOP; require complete bounded child history with actual nonpaid actor-only steps, no paid or unknown child, quiet main and exact 34-path CI and merge tree. Recheck immediately before merge and verify the actual merged timestamp before treating it as a prewindow generation fence. Keep relay #33 and paused routes, no migration/policy rewrite, preserve retention. No old process exit or original custody is claimed. A fresh generation-specific launch still requires separately verified adoption, original clock and live-budget gates; never reuse missing custody. No paid calls, production mutation or scientific closure established by this candidate. Exact new hosted CI pending.

The first remote-fence candidate 91082fb3 hit five old static CI assertions that enumerated #986 as the final supported release; actual disposable conditional query PG16 job passed. Update exact assertions to include #987, not waive previous mandatory checks. Complete the existing runner's fenced Day8 mode (no reinstall, no relay redeployment): verify exact merged #987 and original merge clock, unchanged historical conditional commission run 46200740736 (old artifact remains unexpired at this observation), current paused pins, identical review and migration bytes on both releases, repeat PG/GH zero-consumption exclusion before any child, then create one repository metadata claim P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM with value current-main:reviewed-head. Creation only; no update, deletion, adoption, or automatic retry after existing/unknown claim. Separate local generation directory preserves original absent custody. If any guard fails, hold; never infer physical gate-out or close scientific families. New tests exercise duplicate claim, stale evidence, exact historical policy proof and fenced runner ordering. This is the proposed reviewed prospective continuation of the same original Day8 scope and single 32-unit maximum, not an additional budget allocation. Exact new CI and actual owner execution remain required.
