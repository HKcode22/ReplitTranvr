# Tiers — canonical failure, cause, mechanism, repair, test, component and simplification tracking

One logical tracking area, existing physical source paths preserved. No copied or parallel registers.

| Tier | Meaning | Canonical source |
| --- | --- | --- |
| F | Actual failures, risks, recurrence and scientific acceptance | [F/I/T/C recovery register](../../data-collection/phase6/RECOVERY_REGISTER.md) · [F guide](../../data-collection/phase5b/TIER_F_FAILURES.md) |
| W | Why — underlying cause, contributing conditions, evidence/unknowns | [W/H causal learning appendix](../../data-collection/phase6/WHY_HOW_CAUSAL_REGISTER.md) |
| H | How — exact causal execution path, boundary and impact | [W/H causal learning appendix](../../data-collection/phase6/WHY_HOW_CAUSAL_REGISTER.md) |
| I | Implementation/engineering repairs and scope | [Same canonical register](../../data-collection/phase6/RECOVERY_REGISTER.md) · [I guide](../../data-collection/phase5b/TIER_I_IMPLEMENTATIONS.md) |
| T | Regression/test evidence and exact scope | [Same canonical register](../../data-collection/phase6/RECOVERY_REGISTER.md) · [T guide](../../data-collection/phase5b/TIER_T_REGRESSIONS.md) |
| C | Integrated completion/acceptance components | [Same canonical register](../../data-collection/phase6/RECOVERY_REGISTER.md) · [C guide](../../data-collection/phase5b/TIER_C_COMPONENTS.md) |
| S | Phase 5B simplification and reduction assignments | [S register and engineering closure ledger](../../data-collection/phase5b/SIMPLIFICATION_REGISTER.md) · [S guide](../../data-collection/phase5b/TIER_S_SIMPLIFICATIONS.md) |
| Matrix | Derived crosswalk and closure projection | [Existing closure matrix](../../data-collection/phase5b/closure-matrix.json) |

For current incident evidence and actual work, use [master issue #413](https://github.com/HKcode22/ReplitTranvr/issues/413) and the newest applicable dated checkpoint. Record each actual workflow/job/step, UTC, exact revision, cause/unknown, existing F/W/H IDs and impact. Same cause across runs is recurrence, not new F. New IDs only for genuinely distinct scoped items with reciprocal links and actual tests; use existing projection/validation per AGENTS. Engineering closed, deployment pending, operational evidence pending and scientific acceptance are separate. Do not infer all F closed or manufacture a current count from an old guide. [Back to governing documents](../README.md).
