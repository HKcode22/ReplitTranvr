# UV022 C+D primary/private start order repair — 2026-12-19 19:05 PST

Branch `phase6b/uv022-clean-restart` parent `e9b00c0fb4849be81b3b99fbb58f5b8513d836c8`. I405/T402 c02; W205/H205; S040.

## Actual failing evidence
[GitHub Actions run 50573004198](https://github.com/HKcode22/ReplitTranvr/actions/runs/50573004198), Node job 156049032924, failed existing worker test 897: `S040: continuous primary and private expiry cannot overlap or reuse a prior clean primary readback`. It counted two PRIMARY ticks while PRIVATE was still operating; expected one. Newly added bounded cancellation tests themselves passed. The previous change unintentionally inserted an extra Promise microtask before entering a retained primary/private tick, altering the existing in-process ordering fence. This is a reproducible fixture regression, not claimed live deletion.

## Repair
- `observeTickUntilStopped` now invokes the already admitted callback synchronously in the existing lane turn and only then awaits the asynchronous result and abort race. No pre-start extra microtask. No call count increase, retry, new timer when healthy, or new actor.
- Added focused direct same-turn regression; retained the original S040 test without weakening its assertion.
- Both bounded owner and continuous C+D supervisors retain the existing cancellation-to-unknown NO_REPLAY path and independent peer operation.
- Exact-head four-job successor CI required. The previous failing run is retained as evidence and is not silently declared green.

No main/pilot, production database, paid provider, rights, STOP, retention contract or source-signed scope change.
