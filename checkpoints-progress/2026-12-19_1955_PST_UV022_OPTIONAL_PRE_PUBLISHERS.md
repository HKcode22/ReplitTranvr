# UV022 I411/T408 — optional PRE review / attestation isolation

**Time:** December 19, 2026, 19:55 Pacific. **Repository:** `HKcode22/ReplitTranvr`. **Exclusive branch:** `phase6b/uv022-clean-restart`.

## Prior exact-head evidence
Predecessor `fd8a85b20109dcfb450ef308d1b3b9f732608dd2`, [GitHub Actions run #50577705564](https://github.com/HKcode22/ReplitTranvr/actions/runs/50577705564), **4/4 completed PASS** at inspection: Node job 156063701176 (946 pass / 4 skip / 0 fail), disposable PostgreSQL 16 job 156063700975, authentic prior-main PostgreSQL SQL contracts job 156063701241, complete-main overlay job 156063701254. This does not transfer exact-head proof to the successor.

## Root cause and implementation
I410/T407 corrected detached POST role configuration holds but the shared aggregate classifier did not yet include the separately optional signed PRE reviewer or detached PRE attester. The governing Phase 6B specifically says PRE_REVIEW is optional and cannot obstruct SOURCE/base PRE/POST/retention; independently scoped detached PRE attestation is also optional rather than a prerequisite for base PRE.

- `server/collection/runtime.mjs` — expand the existing (single) `configurationHoldBlocks` helper to recognize `preReview`, `preAttestation`, `PRE_REVIEW`, and `PRE_ATTEST` as configuration-only optional peers, but only with a separately assembled SOURCE/PREPARE/PRE/retention lane. Do not change a selected reviewer's own role or proof requirements.
- `tests/one-wake.test.mjs` — T408 shows independently executed PRE/SOURCE/retention results keep their non-GO exit status even with those optional role holds; review-only owner and critical actor holds remain nonzero.
- `tests/uv022-runtime-report-boundary.test.mjs` — T408 checks all four optional names against base and peer-only configurations, preserving rejection of missing mandatory roles.
- Atomic canonical register updates: `RECOVERY_REGISTER` I411/T408, `WHY_HOW_CAUSAL_REGISTER` W211/H211, `SIMPLIFICATION_REGISTER` S044 continuation, `REPAIR_RELEASE_REGISTER`; accompanying SHA pins updated together in `CURRENT_GOVERNANCE/MANIFEST.json`.

## Boundaries
The change is reporting-only and does **not** weaken a selected signed PRE publisher or attester's own admission, independent scientific review, STOP, exact identities/clocks, source rights, restricted SQL roles, retention, immutable packet custody, or NO_REPLAY. Missing or unknown publication remains an explicit per-lane hold. It creates no provider call, schema, role, scheduler, queue, retry, paid GO, or production adoption. Main and pilot remain untouched.

## Acceptance and next owner actions
This checkpoint is committed with I411/T408 source and register updates; read the containing successor commit SHA from the authorized branch. Full local Node/PG16 execution was unavailable in this GitHub-only connected environment. Run the **next explicit four-job offline batch** at the successor exact head, preserve all failures and repair any finding. Protected commissioning (roles/catalog, signed prospective rights and calendar, STOP/budget, relay/target, no duplicate dispatcher, exact owner adoption, retention) and subsequent authentic SOURCE/PRE/POST plus physical-label scientific yield remain separate B/C stages, not implicit proof from CI.
