# December 2 — non-paid engineering and exact CI reconciliation

## Current source and CI state

Current production `main` is `328d9b84f7afcd377624952d03e6062fe34c0ad2`. The latest 100 completed `main` workflow executions contain zero failures. The linked callback-only build failure [47011257840/job143929410867](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840/job/143929410867) is on hotfix branch `hotfix/20261202-f021-active-history-overflow`, exact head `7448da433e5427da4415c1c476ff02b4938e5489`, and failed the V6 source-equivalence pin check. It is not a current-main failure.

Draft PR #997 remains at exact head `ffeebbe9220b5852a7583b3871b8d5e97633f23d`. Its exact-head inventory has 88 workflow checks: 55 successful, 33 skipped, zero failed and zero pending. V6 reviewed-source build run [47042554056](https://github.com/HKcode22/ReplitTranvr/actions/runs/47042554056) and source-diagnostics run [47042554113](https://github.com/HKcode22/ReplitTranvr/actions/runs/47042554113) passed. The PR has not been merged or deployed.

## Newly reconciled engineering scopes

| Scope | Verified result | Remaining axis |
| --- | --- | --- |
| S004 / I208 / T205 | ENG_CLOSED for the tested workflow-selection cleanup at #997 exact head; ordinary flows retain native policy and tokenless wrapper, historical read-only custody remains | Actual active SOURCE derivation and coordinated deployment; F007/F027 remain as recorded |
| S023 / I209 / T206 | ENG_CLOSED for matching inactive protected route-shadow consolidation at #997 exact head; refusal, partial-delete and no-op read-count cases passed | Owner-controlled adoption and live F034/F046 readback |
| S026 / I218 / T215 | ENG_CLOSED for the schedule-independent existing-lease reaper at #997 exact head; exact offline watchdog-safety job 144034265040 passed | Deployment and actual schedule/lease recurrence remain open under F021/F041 |
| S012 / I217 / T214 | ENG_CLOSED for the isolated, non-admitting T6 PRE-derived draft; offline and V0116 disposable PG16 jobs [47042553631](https://github.com/HKcode22/ReplitTranvr/actions/runs/47042553631) passed | Independent signed POST, distinct durable settlement, prospective authorization and scientific evidence remain open |
| S024 / I204 / T201 | ENG_CLOSED for the canonical hash- and manifest-bound non-admitting preview | SQL claim, waiter and Stage14 integration remains ENG_OPEN; no reviewed prospective manifest or signature is present in this checkout |

No F status was changed to CLOSED. The operational F families still need their named production readback, cadence, custody or deployment evidence. The P0/P1 scientific F families remain outside this non-paid engineering pass. No provider request, production database write, paid arm, migration installation, merge or deployment occurred during this reconciliation.

## Successor verification follow-up

PR #997 head `f46bfe8d427710f61d5698469c1ae94d316ac18d` passed 55/55 executed checks; 33 existing checks were intentionally skipped. The corrected fixed-metadata job passed the T219 recovery-register path test. The staged S024 V0123 SQL preview passed disposable PG16 [run 47052779764, job 144068601512](https://github.com/HKcode22/ReplitTranvr/actions/runs/47052779764/job/144068601512), explicitly with no admission. T214's draft immutability hardening passed Offline Safety [job 144068600090, 11/11] and V0116 disposable PG16 [job 144068600430, 15/15]. The S011 owner migration-stack reuse/replay-refusal regression passed its PG16 test [job 144068596419, 12/12].

These results close only the named engineering test scopes. S012 independent signed T6 POST/settlement and S024 prospective SQL/runtime/admission integration remain open; no prospective manifest/signature, production rollout, active SOURCE custody readback or F-series acceptance is inferred. Main remains `328d9b84f7afcd377624952d03e6062fe34c0ad2`; #997 remains a draft and unmerged.

## December 3 exact CI and reported V6 failure recheck

The reported run [47011257840/job143929410867](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840/job/143929410867) is a `pull_request` run from `hotfix/20261202-f021-active-history-overflow` at `7448da433e5427da4415c1c476ff02b4938e5489`, not a `main` run. Its V6 callback-build suite failed `requires exact committed pin whenever the full history is available`: the `.replit` build pin was still `8c9c705d19e58765c0b238e7bd92c263804b338c` while the exact candidate advances the reviewed build pin to `90d3abc81f11c7be6cada086b22df3fbec840654`.

The failure is corrected in the consolidated #997 candidate: its exact-head V6 verification job [47062311191/144100579636](https://github.com/HKcode22/ReplitTranvr/actions/runs/47062311191/job/144100579636) passed on `7d2b93e558ca0e867db707f4367090f3254813fa`. All 88 exact PR checks completed: 55 succeeded, 33 were intentionally skipped, with zero failures or pending. The added S024 V0123 trace metadata also passed disposable PostgreSQL 16 job [47062311321/144100581724](https://github.com/HKcode22/ReplitTranvr/actions/runs/47062311321/job/144100581724). A fresh sample of the latest 100 completed `main` runs had zero failures. #997 remains draft and unmerged; no publication, migration installation, production change, provider call, or scientific acceptance is claimed.
