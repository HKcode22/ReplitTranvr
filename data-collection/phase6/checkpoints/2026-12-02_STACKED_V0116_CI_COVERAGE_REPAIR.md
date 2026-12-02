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
