# UV022 I398/T395 disposable PostgreSQL fixture correction — December 19 Pacific

Branch phase6b/uv022-clean-restart. Predecessor 46a1e33569f3a7200a513cdaca09d18df90a1f81; exact CI [50568780152](https://github.com/HKcode22/ReplitTranvr/actions/runs/50568780152).

The real **disposable PG16** job 156035608235 failed in `tests/pg16-source.mjs:84`: the deterministic expected SOURCE receipt omitted `httpStatus: 200` and `providerResponseObserved: true` after I398 introduced those explicit transport evidence fields. The provider-204, source original, queue and retention SQL checks before this assertion passed. This is a fixture-expectation mismatch, **not a production database incident**.

Correct the precise test contract only. Do not revert SOURCE observation evidence or weaken unrelated SQL assertions. No signed study authority, data acquisition, replay, role, provider, production schema or original study records changed. This commit remains I398/T395 test repair; successor exact-head four-job CI is required. The older passing [50566644225](https://github.com/HKcode22/ReplitTranvr/actions/runs/50566644225) was for the predecessor code without I398, not this fix.
