# Dec 2 — Stacked PR V0116 PG16 coverage without a duplicate workflow (I216/T213)

## Root cause and exact observed evidence

Main production remains `1ac2bc800b470ff70be70fee234cf8789a2b5eba`; stable #996 is `57cf3d152f235362f8c4a765068065e1038f214e` with 50 green checks and 33 skipped. Draft #997 targets the #996 branch, not main. Its predecessor `60274424470a8718514797dd7d3e2723331f5956` had four successful checks and four skipped; [conditional-post-offline-contract](https://github.com/HKcode22/ReplitTranvr/actions/runs/46993305586/job/143865849589) passed all 132 tests including I215/T212's new synthetic actor-and-catalog shape cases, but exact-head checks did not contain the `conditional-v0116-owner-real-pg16` test. The root cause is an existing `on.pull_request.branches: [main]` on `.github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml`, excluding reviewed stacked PRs.

## Actual reduction

Delete just the main-only pull_request base restriction from the EXISTING workflow. Preserve every precise source, migration, test and workflow path filter, the original two CI-only disposable PostgreSQL16 jobs, least-privilege `contents: read`, no `pull_request_target` or `workflow_dispatch`, and all no-provider/offline guards. In particular V0116 real-PG16 asserts `GITHUB_JOB=conditional-v0116-owner-real-pg16`, exact Docker service identity, `V39_P7_V0116_DISPOSABLE_PG16=1`, `ADB_AUTO_COLLECT=0`, `V39_PHASE6_PROCESS_ARMED=0`, and no production DB credentials. No new CI job, GitHub secret, producer GET, paid execution, role, migration, schema, or release gate. Future relevant PRs targeting a reviewed predecessor can obtain the same required actual PG16 tests without a release-specific branch whitelist.

T213 is a static regression in existing `tests/phase5b_progress_report_v39.test.mjs`, checking absence of the base filter, required exact sensitive file path filters, existing job, safe fixture and readonly permissions. Isolated workflow-condition verification: old workflow rejected / new workflow accepted. Actual hosted trigger and PG16 test results are required before I216/T213 can be ENG_CLOSED. I215/T212 also remains PG16 TEST_PENDING; an offline all-green 132/132 is not a PG16 result.

Trace F046 -> I216/T213 -> C009/C010 -> S009. Do not create a duplicate F/S. Canonical projection verified idempotent; totals 60 F / 216 I / 213 T / 10 C / 38 S, 23 narrowly closed F / 37 open (14 operational, 23 scientific).

## Remaining completion and workload assessment

Unfinished/partly implemented S parents: S008, S009, S011, S012, S014, S024 (6 of 38); 32 have established scoped engineering reductions but may still need deployment/evidence. The 37 open F families are not necessarily 37 coding fixes. Critical engineering packages: future-only standalone conditional T6 association/outcome S012, coordinated prospectively signed SQL/runtime timing S024, generic deployment S009/F046, remaining evidence-backed redundancy S008/S011. S014 lawful actual Packet B parity and F scientific acceptance require positive prospective preserved data, not synthetically produced CI. No fixed time-to-completion is supportable from code counts alone because protected releases, scheduled observation, scientific source availability and independent validation are external prerequisites. No promise of unattended ongoing work.

This patch is CI and documentation only, not a V6 executable-source change, so existing .replit source pin intentionally remains unchanged. #996 and production main untouched; #997 remains draft. No Codex/Replit Agent, provider rearm or production data mutation.

## Exact hosted evidence and scoped closure

The exact [#997 source head `0ebd9f3d5b2c37cbc0b3f7beea239b05e2bcf851`](https://github.com/HKcode22/ReplitTranvr/commit/0ebd9f3d5b2c37cbc0b3f7beea239b05e2bcf851/checks) completed 10 checks: six successful, four intentionally skipped, zero red or pending. The two extra V0116 workflow jobs appeared because the main-only base filter was removed; no new jobs or workflow definitions were added.

- [Original actual nonsuperuser V0116 PostgreSQL16 job](https://github.com/HKcode22/ReplitTranvr/actions/runs/46994899973/job/143871529776) **14/14** real PG16 tests executed, zero skipped/failed; the log contains `V0116_OWNER_AND_CONDITIONAL_STORAGE_ACTUAL_PG16_ALL_TESTS_EXECUTED_NO_PROVIDER`. The two added T212 cases verified absent-before-install and correct/incorrect exact V0116 constraint under real restricted writer/reader roles.
- [Existing independent disposable-only PG16 job](https://github.com/HKcode22/ReplitTranvr/actions/runs/46994899973/job/143871530085) **60/60**.
- [Conditional offline tests](https://github.com/HKcode22/ReplitTranvr/actions/runs/46994899815/job/143871531379) **132/132**.
- [Fixed-metadata-only](https://github.com/HKcode22/ReplitTranvr/actions/runs/46994899837/job/143871530811) successful; `T213 existing V0116 real-PG16 workflow runs on stacked review PRs` is **ok 18** in the 18/18 progress-report segment; all the other complete metadata steps green. Direct offline and conditional-query PG16 jobs also green.

**I215/T212** and **I216/T213** are now **ENG_CLOSED for their exact tested engineering scopes**, **DEPLOY_PENDING**. Parent S008/S009/S011 still have unclosed deployment/integration and measured-redundancy work, F046/F048 remain NOT_CLOSED, and no scientific / paid acceptance is inferred.

## Production watchdog trace, no new F

Read-only [main latest 100](https://github.com/HKcode22/ReplitTranvr/actions): **16 successes, 14 failures, 70 skips**. All 14 failures are the **same** old-main V0087 lease-watchdog family, not distinct F defects. [Latest run 46994946481](https://github.com/HKcode22/ReplitTranvr/actions/runs/46994946481) failed at `HOLD_P6_LITERAL_GATE_V39_PHASE6_PROCESS_ARMED` before installing dependencies, opening PostgreSQL or calling a provider. Current main still `1ac2bc800b470ff70be70fee234cf8789a2b5eba` at latest verified read. #996 staged S026 logic allows disarmed nonpaid lease recovery only with `P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED='1'` and existing protected evidence. The runtime variable value cannot be confirmed through current read-only connector; no secret is exposed. Therefore #996 merge alone cannot be claimed to resolve every future watchdog failure, and no new relaxation, rearm or reaper bypass is authorized. F041/S026 existing family retained, production adoption + live config/custody readback pending.

## Completion accounting

Unfinished S parents remain S008, S009, S011, S012, S014, S024: 6/38. The 32 other S items have scoped engineering closure, not necessarily production acceptance. F family totals unchanged 60; 23 narrow CLOSED, 37 NOT_CLOSED (14 operational and 23 scientific priority). New I216/T213 is accepted, giving 216 I and 213 T, 10 C. Real scientific evidence still needs prospective independent SOURCE→cutoff-safe T6 PRE→durable Packet B→original outcome/settlement, with separate physical gate-out acceptance. Under the existing FIRST_T_PLUS_2H conditional target, the T-6h→T+2h same-flight evidence chain spans eight flight-relative hours (6+2), independently of development speed. Repeated prospective effectiveness requires more than a one-off synthetic green test. No credible project-finish clock follows from CI counts. 
