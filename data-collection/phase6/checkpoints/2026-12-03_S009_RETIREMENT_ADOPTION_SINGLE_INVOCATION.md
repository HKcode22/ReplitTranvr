# S009/S011 single-invocation retirement and adoption — December 3

## Scope

This closes the open S009/S011 engineering item for reusing the actual disable-only retirement receipt in the existing Day8 successor/adoption paths. In both the #992 adoption shell and the same-calendar cutover shell, the retirement helper already performs final custody reconciliation and disable-only readback. The shells then repeated an immediate hosted-variable inventory before the retained final pre-merge guard.

The repair removes those redundant immediate reads. Each fresh-retirement path still invokes the existing helper once, checks its actual disposition receipt, runs the existing retention and pin checks, and preserves the final STOP/PRE task census, paused-admission/future-publication verification, quiescence check, final retired-variable readback, exact PR/head/CI checks, clock fence and explicit merge command. The already-retired recovery path still performs its existing read-only verification. No policy, historical claim, clock, workflow, provider, migration or database behavior changed.

## Verification

- Code commit: [`3e293343e5c0e56211a62ee7b67a833c43e57720`](https://github.com/HKcode22/ReplitTranvr/commit/3e293343e5c0e56211a62ee7b67a833c43e57720) on draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997).
- Focused retirement/adoption tests: 24/24 passed locally, including source assertions for one retirement invocation and retention of the final guarded readback.
- Exact PR head: 55 checks succeeded, 33 were intentionally skipped, and none failed or remained pending. Fixed-metadata diagnostics passed at [run 47065433563, job 144111104678](https://github.com/HKcode22/ReplitTranvr/actions/runs/47065433563/job/144111104678); disposable PG16 passed at [job 144111104413](https://github.com/HKcode22/ReplitTranvr/actions/runs/47065433563/job/144111104413); V6 callback build passed at [run 47065433550, job 144111105021](https://github.com/HKcode22/ReplitTranvr/actions/runs/47065433550/job/144111105021); Offline Safety passed at [run 47065433422, job 144111104809](https://github.com/HKcode22/ReplitTranvr/actions/runs/47065433422/job/144111104809).
- The latest 100 completed `main` workflow runs contained no failures at this check. The user-linked [run 47011257840/job 143929410867](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840/job/143929410867) is a pull-request run from `hotfix/20261202-f021-active-history-overflow` at `7448da433e5427da4415c1c476ff02b4938e5489`; its V6 test rejected the stale `.replit` callback pin. The consolidated candidate's exact V6 job above passed.

The first register-only successor `db9c7d9d` exposed a mirrored closure-matrix drift in fixed-metadata diagnostics: F010/F046 lacked the new I224 links and the I/T counters were stale. Applied the existing canonical projection to `closure-matrix.json`; it changed only those two implementation lists and the counts to 224 implementations / 221 regression scenarios. Recovery-register/projection tests now pass 26/26 and progress-report tests 17/17. Exact CI for the corrected documentation successor is pending.

## Current status and limits

I190/T187, I191/T188 and I192/T189 are now ENG_CLOSED for their tested code scopes. I191 still has ORCHESTRATION_PENDING; I190 remains DEPLOY_PENDING. I224/T221 closes only the duplicate immediate-read simplification. F007/F010/F046 operational evidence, fresh production custody, deployment and scientific acceptance remain distinct axes. S024 remains ENG_OPEN until a genuine reviewed prospective manifest and signed timing profile are available for claim/runtime integration. S012's independent signed POST and durable settlement, plus all paid P0/P1 end-to-end validation, remain outside this non-paid pass.

PR #997 remains open and draft. No production retirement or configuration change, migration installation, merge, publication, provider request, paid action or scientific acceptance was performed or inferred.
