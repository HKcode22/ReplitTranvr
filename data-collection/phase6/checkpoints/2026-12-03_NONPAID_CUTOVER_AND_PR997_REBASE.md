# December 3 — nonpaid cutover and PR #997 main reconciliation

## Owner cutover receipt

The owner-supplied Shell output reports PR #1003 merged and the four existing Replit runtime, primary expiry, Phase7 expiry, and TravnrClockRelay pins synchronized. The owner then dispatched due-only retention run [47151460817](https://github.com/HKcode22/ReplitTranvr/actions/runs/47151460817). Independent GitHub readback confirms current main `104ac28f3380a0eded82c2157e0547af0169e31c`, all four pins equal that SHA, and both jobs succeeded: primary FIDS expiry job 144413767790 and Phase7 expiry job 144413767084.

This is a nonpaid current-main baseline result. It does not establish future scheduler recurrence, backup/PITR, a complete retention history, actual scientific observations, or scientific acceptance. GitHub reports no submitted review decision for #1003; the merge is recorded as owner-authorized adoption, not independent review.

## Linked historical V6 failure

Run [47011257840/job 143929410867](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840/job/143929410867) ran on historical PR branch `hotfix/20261202-f021-active-history-overflow`, head `7448da433e5427da4415c1c476ff02b4938e5489`. Its V6 source-equivalence test reached the exact committed-pin assertion and failed: the `.replit` pin was an ancestor, but executable files had changed after that reviewed pin. The build guard correctly refused the drift; the test incorrectly treated ancestry alone as sufficient. The guard was not relaxed. On current main, `.replit` pins `a739212c788c8e0e72dd60b86d69383a612a2416`, and the exact current-main V6 verification [47151310011](https://github.com/HKcode22/ReplitTranvr/actions/runs/47151310011) passed at `104ac28f`.

## Draft #997 integration after #1003

Draft #997 previously targeted main `328d9b84` and had exact successful checks at its then-head. The current candidate now merges latest main `104ac28f` at merge commit `2e1f67dc666196c6e1120ca4554542d6ae38c7c9`. Its `.replit` V6 build pin is updated to that exact merged source commit so the strict callback-only guard can verify all executable inputs from the combined source. Exact hosted checks for the updated draft head are pending; the PR remains draft and no production publish or merge was performed by this continuation.

## Remaining evidence boundary

I227/T224 remains closed only for its tested standalone T6 issuer and settlement candidate. S012 remains open for prospective authorization, deployed integration, actual independent custody/readback, and eligible scientific evidence. F007/F026/F042 and F046 retain their separate operational and live-evidence scopes. This continuation performed no provider request, paid action, migration, or Replit publication. The owner separately ran the due-only retention workflow recorded above; that workflow is a bounded database cleanup, not a production source release or scientific acceptance.

## December 3 V6 stale-pin test correction

The old run's red result is historical and cannot be rewritten. Its underlying CI regression is corrected in commit [`c3dd27cb`](https://github.com/HKcode22/ReplitTranvr/commit/c3dd27cb3f7da39b254c06a7e4bc3b86955d8ef0) on draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997): the V6 test now checks executable-input drift using the same path list as the guard. An ancestor pin with changed executable inputs must return exit 2 and `EXECUTABLE_DRIFT_AFTER_PIN`; an ancestor with identical inputs must return the verified marker. The build guard and `.replit` pin were not changed.

Local focused V6 tests passed 3/3 and `npm run check` passed. The repository traceability check also passed with zero orphan implementations and zero stale requirements. The separate local registry configuration check was blocked because this checkout lacks `DATABASE_URL` and `V39_DATABASE_RUNTIME_URL`; no environment values were changed. On exact PR head `c3dd27cb3f7da39b254c06a7e4bc3b86955d8ef0`, hosted V6 workflow [47154320617/job 144424060277](https://github.com/HKcode22/ReplitTranvr/actions/runs/47154320617/job/144424060277) passed; the complete PR check set finished with 59 successes, 33 intentional skips, zero failures and zero pending checks. Current main remains `104ac28f`; its exact V6 run [47151310011](https://github.com/HKcode22/ReplitTranvr/actions/runs/47151310011) also passed. The regression-test correction remains on draft #997 and is not yet on main. This update adds no new failure family or closure claim; it makes no provider, paid, production database, or Replit publication change.

## December 3 exact current-main CI census

Read-only GitHub census of the latest 100 main runs found 26 runs at exact main `104ac28f`: 11 succeeded, 15 were safely skipped, and none failed. The current-head callback build [47151310011](https://github.com/HKcode22/ReplitTranvr/actions/runs/47151310011), heartbeat [47155009106](https://github.com/HKcode22/ReplitTranvr/actions/runs/47155009106), due-only retention [47151460817](https://github.com/HKcode22/ReplitTranvr/actions/runs/47151460817), and V0087 watchdog [47156987578](https://github.com/HKcode22/ReplitTranvr/actions/runs/47156987578) all succeeded. Earlier red runs in the queried history are on predecessor heads and remain preserved as history; this census does not establish future recurrence, live scientific readiness, or paid authorization.
