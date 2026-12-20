# UV022 I414/T411 — existing full-main rolling control and heartbeat coverage
**Time:** December 19, 2026 20:10 PST. **Exclusive branch:** `phase6b/uv022-clean-restart`, `HKcode22/ReplitTranvr`.

## Engineering issue confirmed
The current `scripts/uv022-verify-automation-coverage.mjs` structurally required 10 real full-main SOURCE/PREPARE/PRE/POST/retention/lease/callback integration anchors, but **did not check the original scheduled two-hour rolling-session controller or its independent nonpaid heartbeat**. A complete-main overlay could therefore have passed structural automation checks while omitting these liveness owners. This is a code-path test inventory weakness, not evidence that the live owner is absent.

## Change
- Extend the existing immutable automation inventory with original-main `.github/workflows/phase6-rolling-controller-bounded-session.yml`: actual root schedule, original native executable, reviewed owner approval and process arm.
- Extend it with the original-main `.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml`: existing nonpaid controller-health cron, actual original native executable and explicit disabled-by-default provider/process flags.
- No new UV022 cron is introduced. The same `verifyUv022OperationalCoverage` verifies exactly 12 real inherited anchors, no secrets, SQL or provider calls.
- T411 in `tests/uv022-automation-coverage.test.mjs` checks missing/dormant clocks, no duplicate workflow, zero new SOURCE schedulers and liveSchedulerVerified/productionCommissioned remain false.
- TIERS I414/T411, W214/H214, S044 continuation and repair/release history updated atomically with four manifest SHA pins.

## Evidence boundaries
[A] This is offline software/CI structural completeness, **not** actual enabled/active GitHub schedule or healthy controller proof. [B] Commissioning still requires owner-reviewed code/capabilities, signed scope, actual restricted SQL catalog/credentials, budget/STOP/rights, lease relay, main overlay and rollback. [C] Actual lawful prospective SOURCE/PRE/POST originals, feature-source observations, same-leg physical gate-out labels, expiry and Phase7B scientific yield remain evidence-gathering tasks. The main `Phase6 autonomous GitHub controller heartbeat` run [50569334968](https://github.com/HKcode22/ReplitTranvr/actions/runs/50569334968) had previously failed a freshness/retention-backstop condition; this static coverage addition DOES NOT fix or reclassify that incident.

## CI and implementation bounds
Parent engineering head for this batch: `085b9930e6a990632c5a802f3da0964c45eb8b45`, I413/T410 [CI 50579023790](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579023790) (Node 950 passed/4 skipped; other jobs in progress at initial checkpoint). The new successor requires its own exact-head Node, disposable PG16, authentic PG16 and complete-main tests. No main/pilot changes, grants, provider calls, paid GO, production deployment, new database, or scientific claims.
