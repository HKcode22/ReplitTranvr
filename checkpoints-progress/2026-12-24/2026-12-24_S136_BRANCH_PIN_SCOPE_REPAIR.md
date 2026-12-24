# S136 — UV022 branch-pin scope repair and protected audit result

**Date:** 2026-12-24 UTC  
**Branch:** `phase6b/uv022-clean-restart`  
**Scope:** engineering/configuration and non-paid verification only

## Observed result

The exact current branch head before this checkpoint was
`65aaef665686f19c075b5ae7d3fccc70723af558`. Offline CI run [#51511858230](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511858230) passed the four required job families: regression, disposable PG16, authentic SQL contracts, and complete-main offline.

The owner-only manual helper was run from the repository checkout rather than `~/workspace` and correctly requested the protected non-paid probe. The existing-actor audit [#51513255233](https://github.com/HKcode22/ReplitTranvr/actions/runs/51513255233) completed successfully as a diagnostic. It reached the six existing restricted actor sessions and observed the current PRE pin, but reported `SOURCE_CODE_PIN_CURRENT HOLD` while the repository-scoped source pin had already been set. The protected actor job uses the `phase6-protected-runtime` environment; its environment-scoped secret therefore overrides a repository secret of the same name. This is a secret-scope collision, not evidence that the source code or actor sessions are absent.

The same audit found no configured `UV022_PROTECTED_ROLE_PLAN_BASE64` / `UV022_PROTECTED_ROLE_PLAN_SHA256`, so it remains a non-paid diagnostic and does not establish independent SQL role/function/table approval. No provider call, paid operation, role grant, or database write was performed.

## Engineering change

Added `scripts/uv022-owner-rebind-branch-code-pins.sh` and
`tests/uv022-owner-rebind-branch-code-pins.test.mjs`. The helper:

1. resolves the live branch head;
2. refuses to mutate approvals unless exactly one completed successful run at that head has all four required CI jobs;
3. updates only the existing `UV022_APPROVED_SOURCE_CODE_SHA` and `UV022_APPROVED_PRE_CODE_SHA` names in the protected environment and repository scopes;
4. dispatches only `UV022_AUDIT_EXISTING_ACTORS_NO_PAID` on the branch manual workflow.

The test covers shell syntax, the four-job guard, both secret scopes, ordering, and the absence of paid/provider/SQL-grant actions. This change creates no new gate. It requires fresh exact-head CI and a new pin/readback after the commit is pushed.

## Closure truth

G01–G13 remain the complete governing gate set; no G14 is warranted. G10 remains open for genuine independent current-run POST route and settlement authority. G11 remains open for a genuinely signed Cycle 2 manifest, rights, budget and no-replay rollover evidence. UV022 is not called deployed from this checkpoint.
