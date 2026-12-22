# UV022 C+D cancellation-bounded original operation — 2026-12-19 18:58 PST

Branch `phase6b/uv022-clean-restart`; predecessor `1645f51f33b90cad82cb0431a550f9e169e32f92`.
I405/T402; W205/H205; S019/S040; Phase 5B, Phase 6B, Amendment C+D, Packet A/B independent custody.

## Problem demonstrated by inspection
The one-wake and continuous worker supervisors awaited `tick()` even after the existing owner-side AbortSignal fired. A noncooperative callback can therefore leave the bounded protected wake permanently awaiting one lane. It must never be interpreted as clean idle, an absent source or authority to retry a paid/reserved original.

## Actual engineering
- Added one shared `observeTickUntilStopped` in `server/collection/worker.mjs` for both C+D worker models.
- No change to an already-running tick's admission, original request or transaction.
- Before start: STOP yields `LANE_STOPPED` with zero work.
- After admission: the worker observes STOP, allows a short bounded final readback opportunity and preserves an actually returned receipt; otherwise emits `LANE_EXECUTION_UNKNOWN_NO_REPLAY` and finishes the affected lane without a second call.
- The existing one-wake supervisor still waits for verified PRIMARY_RETENTION before any PRIVATE_RETENTION; an abort does not start private deletion.
- Existing independent SOURCE/PRE/POST/retention peers remain independent and still report their actual results. No new service, timeout budget for healthy work, scheduler, DB role, provider or paid authority.
- Tests: hung continuous callback after owner STOP, prompt actual retention readback, in-flight SOURCE hung with healthy PRE peer, and authentic PRIMARY readback with PRIVATE correctly blocked on STOP.

## Verification boundary
Predecessor I404/T401 was separately committed with native POST 200 and exact due telemetry; [run 50572758450](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572758450) has regression, disposable PG16 and complete-main green at this checkpoint, authentic SQL result still pending.
This new successor requires its own exact-head Node, authentic prior-main PostgreSQL 16, disposable PostgreSQL 16 and complete-main integration verification. Operational receipts, actual STOP, installed role scope, Packet B release and physical gate-out can only be inspected at real protected execution and are not fixture claims.
