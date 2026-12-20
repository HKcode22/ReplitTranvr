# UV022 I409/T406 — actual integrated automation ownership check
2026-12-19 Pacific; only branch `phase6b/uv022-clean-restart`.
Predecessor `f403c9da88a1316f821ef7c590b0c672e0349a61` passed [run 50575857035](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575857035) all four CI jobs (Node regression, disposable PG16, authentic SQL PG16, staged full-main integration).

## Actual code and CI integration
- Add `scripts/uv022-verify-automation-coverage.mjs`, a read-only no-network/SQL/provider audit of the **actual complete main-overlay directory**. It verifies `.replit` still exists and that ten fixed real files show the existing one-use SOURCE dispatcher, signed SOURCE adapter selection, PREPARE, scheduled PRE, lease watchdog, primary retention, one-use POST owner and no-provider recovery. It refuses a new UV022 paid workflow as a duplicate scheduler.
- Add `tests/uv022-automation-coverage.test.mjs`: positive synthetic coverage + every mandatory path/token deletion + duplicate scheduler negative + real staged full-main tree integration when present.
- Add the audit as one extra step in the existing `complete-main-offline` job, immediately after the exact owner staging tree match. No new CI job or worker, no extra scheduler, no production database touch or paid call.
- No historical original main files or governance frozen profiles were changed.

## Why
Previously even complete-main green CI checked a rebuilt application but did not assert the actual automation control-plane owners survive the overlay. Confusing the stripped clean branch with a standalone deployable collector led to a bad shutdown suggestion. This check cannot claim deployment, but it can detect missing or accidentally duplicated workflow connections before any owner adoption.

## Evidence boundary
New successor exact-head CI must pass Node, disposable PG16, authentic original-main SQL, complete-main build AND this actual control-plane audit. Real scheduled GitHub run, exact target/relay code, installed actor ACL, original custody, STOP/budget and physical labels are still startup/first-run checks, not fixture proof. No UV021 retirement or paid GO is asserted.
