# December 4 — S012 reviewer integration and F041 relay adoption

## Scope

This checkpoint records two separate findings against current live code and owner-visible Actions state: the standalone T6 protected POST reviewer route in draft PR #1007, and the current relay target-pin drift. It does not change the PR's draft state or any production setting.

## S012 / F007 — protected standalone T6 POST integration

The exact protected reviewer branch in `scripts/v39_phase7_local_post_review_roles_v39.ts` called symbols from a module that did not export them. Static source-contract checks expected the intended function names but did not execute this branch. Commit `897efa67130accba21cda8a3a616992f024111f8` puts the existing standalone review operation in `phase6ConditionalScheduleProtectedRuntime_v39.ts`, where it shares the already-used source clock, packet binding, source-scope binding, restricted Stage14 reader and POST signer. The local role delegates to that function and returns the existing envelope format.

The integration test now opens the production Unix-socket listener and sends the production request frame through the caller. It verifies the signed envelope and uses the existing standalone T6 settlement/readback function. This removes the import/runtime mismatch without adding a role, query, workflow or new policy. Focused local suites pass 164/164; `npm run v39:typecheck -- --pretty false` and `git diff --check` pass. Exact V6 verify-only reports `PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED`.

The code integration commit is `897efa67130accba21cda8a3a616992f024111f8`; the first exact draft candidate head `a230188b3a04b143d4d0cb1805b7b6c25dfbb1b3` passed all 14 returned PR workflows. The branch then gained a documentation-only checkpoint update at `58fa3d85c9f1c7984706b14aa72e27ce8730f57d`; all 14 returned PR workflows also completed successfully on that exact head. The checkpoint/register consistency test passed 9/9, and the PR evidence now points at the current head while PR #1007 remains a draft. The POST disposable PG16 run [47292698857](https://github.com/HKcode22/ReplitTranvr/actions/runs/47292698857) ran its restricted SOURCE-role PRE partition, POST original SQL and signed publication recovery. The V0116 run [47292698667](https://github.com/HKcode22/ReplitTranvr/actions/runs/47292698667) passed actual restricted-role install, rollback, readback, ACL and expiry plus synthetic POST reviewer/publisher role smoke steps. Source diagnostics [47292698800](https://github.com/HKcode22/ReplitTranvr/actions/runs/47292698800), callback-only build [47292698826](https://github.com/HKcode22/ReplitTranvr/actions/runs/47292698826) and Offline Safety [47292698860](https://github.com/HKcode22/ReplitTranvr/actions/runs/47292698860) also completed successfully.

**Engineering status:** ENG_CLOSED for this protected reviewer-to-settlement code integration. **Deployment status:** DEPLOY_PENDING; PR #1007 remains draft and unmerged. **Scientific status:** VALIDATION_PENDING; no signed standalone schedule policy/custody, actual provider-backed evidence, production settlement or scientific acceptance is inferred.

## F041 / F046 — current relay pin mismatch

At the latest owner-visible observation, ReplitTranvr main was `4101bdc1b5382f22890cedfa1fe7cd1acb44878c`; TravnrClockRelay main was `f66fc6294c16f86fb14aa2f202535992c3701373`; the relay's configured `TRAVNR_APPROVED_TARGET_MAIN_SHA` remained `0cc61dc1b15331b8bdf325f91ea9928ccd32df8f`. Relay run [47292167711](https://github.com/HKcode22/TravnrClockRelay/actions/runs/47292167711) failed before target dispatch with `HOLD_INDEPENDENT_WAKE_TARGET_MAIN_DRIFT`. Read-only cron audit [47284934127](https://github.com/HKcode22/TravnrClockRelay/actions/runs/47284934127) counted 17 HTTP acknowledgements, zero target acknowledgements or executions, and one unresolved observation. The target repository runtime/retention pins also remained at `0cc61dc1`, so changing only the relay variable would not be a coordinated release.

The relay's existing mismatch guard correctly prevents dispatch on drift. Use the existing exact owner cutover/pin-convergence path after an adopted reviewed source is selected. No code change or production configuration write is warranted from this evidence alone. No relay or Replit variables were written, no target workflow was dispatched, and no provider or database operation occurred.

## Next work

1. Continue with the next independently actionable engineering scope from the Phase 5B audit; do not reopen completed register rows or treat missing live observations as code defects.
2. Keep #1007 draft until the owner-controlled review/adoption path is explicitly exercised. Production adoption needs a coordinated owner cutover across target runtime, retention and relay bindings; don't update only the relay pin.
3. Keep actual signed custody, protected publication, lawful source/POST execution, independent settlement and prospective scientific acceptance separately evidenced.
