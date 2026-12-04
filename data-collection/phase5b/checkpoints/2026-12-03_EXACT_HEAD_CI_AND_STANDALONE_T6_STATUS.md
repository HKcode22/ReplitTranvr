# December 3 — exact-head CI and standalone T6 status

## Candidate and failure repair

The active nonpaid candidate is draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997), based on `104ac28f3380a0eded82c2157e0547af0169e31c`. Earlier exact head `2453c73a99639f98ee816df45defadc7144ab952` passed its then-current suite; subsequent candidate commits and check runs are recorded below and in the linked PR. The PR remains open and in draft.

The user-referenced callback build run [47011257840](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840), job `143929410867`, is an immutable historical failure on source head `7448da433e5427da4415c1c476ff02b4938e5489`. The failing step was “Prove source-equivalent callback-only build and historical constraints.” Its original run record remains failed; the repair is established on the current exact candidate, not by rewriting that historical run.

The follow-up aligned `.replit` to the exact source commit containing the reviewed callback and standalone reviewer identity change, while preserving the V6 source-equivalence check. On exact candidate head `2453c73a`, all 51 returned workflow runs completed successfully with no failures or pending runs. Source diagnostics run [47223780087](https://github.com/HKcode22/ReplitTranvr/actions/runs/47223780087) passed both jobs; the reviewed callback-only build [47223780023](https://github.com/HKcode22/ReplitTranvr/actions/runs/47223780023) passed. The local `--verify-only` source-equivalence check also passed. This repairs the current CI failure class while retaining the immutable historical failure record.

## Scoped engineering status

| Scope | Engineering status | Deployment status | Validation status |
| --- | --- | --- | --- |
| S012 / F027 / I227 / T224 — existing standalone reviewer key matches the compiled and standalone PRE reviewer fingerprint | ENG_CLOSED scoped at `9b333855`; exact candidate CI at `2453c73a` green | DEPLOY_PENDING; PR #997 remains draft and unmerged | VALIDATION_PENDING; no live settlement or scientific outcome claimed |
| S007 / S008 / S011 / S037 / F048 / I109 / T103 / C001 / C003 — shared native and conditional POST read cleanup | ENG_CLOSED scoped at exact candidate `2453c73a` | DEPLOY_PENDING | VALIDATION_PENDING for operational evidence; no production fault inferred |
| S037 / S008 / S011 / F048 / I215 / T212 and I227 / T224 / C001 / C003 — readiness snapshot and one-time rollback cleanup | ENG_CLOSED scoped at exact candidate `2453c73a` | DEPLOY_PENDING | VALIDATION_PENDING for production evidence |
| S009 / S011 / F007 / F034 / F046 / I210 / T207 / C009 / C010 — combined exact release metadata acquisition | ENG_CLOSED scoped at exact candidate `2453c73a` | DEPLOY_PENDING; generic owner adoption and coordinated release remain open | No paid or scientific acceptance implied |
| S008 measured N+1 work; S011 linked source-to-PRE-to-Packet-B-to-POST denominator | ENG_OPEN only for a specifically evidenced remaining hotspot; prior tested scopes stay closed | DEPLOY_PENDING where candidate adoption applies | VALIDATION_PENDING actual linked evidence |
| S012 / F007 standalone T6 signed source/task custody, full publication/runtime integration, and source-bound POST settlement | ENG_OPEN | DEPLOY_PENDING | VALIDATION_PENDING |

## Demonstration readiness and next work

The candidate is **not ready for a paid demonstration**. The standalone no-T24 publisher path still explicitly holds with `STANDALONE_T6_REVIEW_AND_PUBLICATION_INTEGRATION_REQUIRED`; signed custody, runtime publication integration, protected deployment/readback, and actual lawful settlement evidence remain open. A green nonpaid exact-head CI result is implementation evidence only.

Continue the existing Phase 5B goal and current registers. Next engineering work is the narrow standalone T6 publication/runtime integration using the already reviewed policy and protected actors, plus any concrete remaining S008 hotspot only after identifying and measuring it. Preserve honest missingness, existing lawful source/cutoff/identity protections, STOP/no-replay, paid routes disabled, and the existing Packet A/B and amendment plans. Do not add another architecture or broaden scientific scope. No production database changes, paid provider requests, merge, draft promotion, or publication occurred in this checkpoint.

## Exact-head follow-up — test portability and live CI confirmation

The audit's S009 automatic draft-promotion correction is present in current #997 head `f106948f87f10d43780bd4e81600d45d4c9e6d24` through the existing owner-controlled guard commit. The helper requires the PR to be explicitly non-draft; its T040 regressions cover draft, missing, null, and malformed states, exact-head merge/squash, and the already-merged no-op. A fresh GitHub read of this exact head found 51/51 successful workflow runs, zero failed runs and zero pending runs. The linked historical run 47011257840 remains red on its original commit; it is not the current candidate head.

Local verification exposed that the existing T110 and T138 shell mocks depended on GNU `date -d`, which macOS does not support. A test-only deterministic Node timestamp adapter now supplies the same epoch behavior without changing production shell or timing assertions. `node --test tests/phase5b_cutover_quiet_v39.test.mjs` passes 37/37, and `git diff --check` passes. This closes test portability only and does not close generic release adoption.

Remaining S012 work is actual signed standalone review custody and publication/runtime integration. Keep it ENG_OPEN; do not treat the green candidate, synthetic receipt tests, or this test-harness repair as paid-demonstration readiness or scientific acceptance. No production database, provider, publication, merge, draft-promotion, or paid action occurred.

## S009 coordinated owner CI pagination — December 3

The coordinated owner launcher previously fetched only the first page of candidate workflow runs and treated `total_count > 100` as a failure. Reuse `gh api --paginate --slurp` and validate consistent totals, full page count, unique run IDs, exact head and PR event, successful first attempts, and the existing required workflows. No release or paid authority changed.

Local T217 coverage uses 101 exact-head runs across two pages and refuses a truncated page, failed run, duplicate ID, wrong head, and rerun attempt. `node --test tests/phase5b_cutover_quiet_v39.test.mjs` passes 38/38; `bash -n scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh` and `git diff --check` pass. This scope remains CODE_COMPLETE_TEST_PENDING until the new candidate head's hosted CI completes; generic release adoption remains open. No live GitHub mutation, database access, provider call, Replit operation, publication, or paid action was performed by the code or local tests.

The first owner-helper candidate push (`4952df8e`) exposed the V6 build's intended source-pin guard: changing the owner helper under `scripts/` after the committed build pin correctly held with `EXECUTABLE_DRIFT_AFTER_PIN`. Candidate `536dfde8` advances the existing build pin to that exact owner-helper code commit. Its local V6 source-equivalence check and three focused tests pass, and its hosted callback-only build verification passed. This changes no runtime source and does not invoke a Replit build or publication.

The exact `536dfde8` CI run [47231197477](https://github.com/HKcode22/ReplitTranvr/actions/runs/47231197477) reproduced a time-edge failure in the existing V0083 disposable-PG16 test at 23:54 UTC: `now + 15 minutes` crossed the UTC budget date, and a preflight guard failed before assertions. Candidate `be7f3b41` added a same-day deadline cap and deterministic boundary coverage; its exact run [47231933996](https://github.com/HKcode22/ReplitTranvr/actions/runs/47231933996) confirmed the boundary unit test passes but the date rollover wait exceeded Vitest's default 10-second `beforeAll` timeout. The current successor caps the date window, waits only when less than 90 seconds remain, refreshes the disposable DB clock after rollover, and bounds setup with a four-minute hook timeout. Local `v39:typecheck` and the focused fixture test pass; the 12 PG16-only cases require hosted disposable PG16.

The same candidate CI runs [47231196976](https://github.com/HKcode22/ReplitTranvr/actions/runs/47231196976) and [47231934456](https://github.com/HKcode22/ReplitTranvr/actions/runs/47231934456) reached V0080's real-PG16 reservation tests during the deliberate 23:50–00:00 UTC dispatch blackout. All five ordinary-path cases then observed the production blackout guard before their intended assertion. The V0080 fixture now explicitly skips only its real reservation suite from 23:45–00:00 UTC, preserving a five-minute startup margin; its separate no-provider blackout tests continue to run. This is a test scheduling condition and does not relax the production blackout. The current exact-head hosted rerun remains pending.
