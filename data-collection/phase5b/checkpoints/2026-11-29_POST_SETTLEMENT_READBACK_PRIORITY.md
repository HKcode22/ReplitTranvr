# Phase5B POST settlement readback priority

Recorded November 29, 2026 at 09:59:35 UTC / 01:59:35 Pacific. Continue the existing draft [PR #987](https://github.com/HKcode22/ReplitTranvr/pull/987), branch `phase5b/20261128-pause-commission-reconcile`, from exact predecessor `b9504fa6094f57257a056a972cd5a05af5e310b7`. Production main remains `b7ca27f81d85525a0f473b25859748b5b68ab854`; relay remains `4a061e1521c786d579dec1ccfa32ed0adec83a34`. This checkpoint records an engineering repair and a separate production acceptance boundary.

## I166 and T163 under F026 and F042

The existing Day5 completion runner could inspect optional nonpaid publication or artifacts before capturing a newly verified POST's independent owner settlement proof. That work can consume the remaining original watermark plus 120-second private linkage window. Its initial reconciliation path could also replace a known execution result with a publication-only result before preserving the exact settlement readback.

The controlled regression begins at W+40 seconds. A valid optional publication pass takes 100 seconds; the previous ordering attempts the owner proof at W+140, after the original W+120 expiry. All three new regression scenarios fail against the predecessor. This establishes an internal ordering defect, not a claim that this exact sequence caused historical production loss.

The repair changes only the existing owner orchestration:

1. Capture already-known verified settlement before optional initial publication when no paid child is currently due.
2. When a paid child is already due, bypass optional initial publication and preserve its existing fresh ledger/account audit and original admission priority.
3. After due admissions, capture newly verified independent owner settlement before optional publication/artifact progress.
4. Preserve the dated positive proof and the later truthful expired/current readback separately. Invalid independent owner proof still holds; no paid attempt is repeated.

The changed implementation is [the existing completion runner](../../../scripts/v39_phase5b_production_completion_986_owner.mjs); regressions extend [its existing owner suite](../../../tests/phase5b_production_completion_986_owner_v39.test.mjs). No new pipeline, queue, migration, credential, provider request, day, draw, cutoff, expiry rule, retry or scientific target is introduced. The consolidated runner remains Day5-only.

## Verification and exact evidence

| Evidence | Result | Boundary |
| --- | --- | --- |
| Three new T163 scenarios on predecessor code | 0 passed / 3 failed | Reproduced the initial-path and polling-path late-proof defect, and failure ordering. |
| Three new T163 scenarios after repair | 3 passed / 0 failed | Proof captured at W+40; later expiry remains explicit. |
| Full owner orchestration and actual bootstrap subprocess suites | 177 passed / 0 failed / 0 skipped | Root reran the final code and strengthened due-admission assertion. Synthetic external boundaries; no production access. |
| Independent reviewer focused T163 plus due-restart case | 4 passed / 0 failed / 0 skipped | No blocking review finding; preserves paid-admission priority and no replay. |
| Register and binary-closure invariants | 7 passed / 0 failed / 0 skipped | Immutable IDs, reciprocal mappings, counts and all six open P0 dispositions preserved. |
| Targeted ESLint and whitespace validation | Passed | Exact successor hosted CI still required after publication. |

The predecessor's [34/34 first-attempt hosted workflows](../reports/2026-11-29_exact_b9504fa_ci_audit.json) were independently inspected. [Full offline run46249274682](https://github.com/HKcode22/ReplitTranvr/actions/runs/46249274682) executed 4,812 passing tests with 256 skipped. [Restricted V0091 run46249274725](https://github.com/HKcode22/ReplitTranvr/actions/runs/46249274725), job141303527226, ran 12/12 guarded PostgreSQL16 cases and emitted `I164_T161_ACTUAL_RESTRICTED_DAY8_STAGE14_COHORT7_OWNER_SQL_PASS`. These validate I163-I165 candidate engineering; they do not cover the new I166 bytes or establish paid production observations. The hosted successor must be evaluated by its own exact SHA.

Main's historical [heartbeat46216399703](https://github.com/HKcode22/ReplitTranvr/actions/runs/46216399703) remains an F041 freshness incident. Later [scheduled retention46244660937](https://github.com/HKcode22/ReplitTranvr/actions/runs/46244660937) succeeded. It does not erase the earlier gap or prove continuous cadence. No failure was rerun to conceal its history.

## Production evidence and effects

Later protected commissioning46200740736 and actor-only46200829980 succeeded after the old startup HOLD, with paid GET and PRE publication skipped. Current public activation and association with authentic original private journals remain unverified in this environment. The dated November28 20:23:12.872Z study census still reports zero linked/cutoff-safe PRE and zero global derived preservation; later zero-due retention is not a fresh all-study census. See the [causal checkpoint](2026-11-29_SCIENTIFIC_RECOVERY_CAUSES_AND_RUNTIME_SCOPE.md).

This repair session made zero provider calls, zero paid API-unit requests, zero production database connections or writes, zero migrations, zero protected workflow dispatches and zero production merges/publications. GitHub branch publication and its CI are separate engineering activity; no dollar cost is inferred from workflow counts. Current provider balance and attributable study spend remain unverified.

Keep **59 F /166 I /163 T /10 C**, **22 narrow closures /37 not closed**. F005, F026, F027, F010, F029 and F042 remain scientifically open. Conditional `CONDITIONAL_QUERY_FILTERED_SERVICE` preservation/settlement cannot certify native operated-leg identity or physical gate-out, and one pilot does not prove recurrence prevention.

## Owner continuation and December 1 decision

Use only the exact reviewed successor helper with the fixed deployed main and original receipt tree, original pause audit, authentic commission/intent/ACK files, and the existing `owner-launches/day5-validation.lock`. If an owner process is active, observe it rather than starting a competing runner. Missing custody is a HOLD, never permission to recreate journals. Completed #986/#32 releases and V0114/V0115/V0116 are not repeated.

The existing original Day5 exception remains at most 12 SOURCE GETs/24 units plus four eligible original conditional POST GETs/eight units, within the actual ledger. It does not grant Day8 paid scope. The repair cannot overcome a network delay, unavailable artifact, expired original window or prior lost acknowledgement; report those limits truthfully.

Broad paid Phase6 stays paused through Monday November30 Pacific. Tuesday December1 at 08:00 Pacific is an evidence-based review without automatic activation. GO requires the existing fresh scientific, preservation, outcome, recurrence, budget, STOP and retention evidence. A missing physical endpoint or lawful usable corpus remains material; optional missing features and a single missed flight do not automatically reopen settled gates. Preserve adopted freeze, signed f.8, Packet A/B, canonical Amendment E, C+D, all 16 feature dispositions, original days and the 20/5/6 split.
