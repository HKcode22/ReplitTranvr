# December 3 — exact-head CI and standalone T6 status

## Candidate and failure repair

The active nonpaid candidate is draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997), base `104ac28f3380a0eded82c2157e0547af0169e31c`, exact head `2453c73a99639f98ee816df45defadc7144ab952`. It remains open and in draft.

The user-referenced callback build run [47011257840](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840), job `143929410867`, is an immutable historical failure on source head `7448da433e5427da4415c1c476ff02b4938e5489`. The failing step was “Prove source-equivalent callback-only build and historical constraints.” Its original run record remains failed; the repair is established on the current exact candidate, not by rewriting that historical run.

The follow-up aligned `.replit` to the exact source commit containing the reviewed callback and standalone reviewer identity change, while preserving the V6 source-equivalence check. On exact candidate head `2453c73a`, all 51 returned workflow runs completed successfully with no failures or pending runs. Source diagnostics run [47223780087](https://github.com/HKcode22/ReplitTranvr/actions/runs/47223780087) passed both jobs; the reviewed callback-only build [47223780023](https://github.com/HKcode22/ReplitTranvr/actions/runs/47223780023) passed. The local `--verify-only` source-equivalence check also passed. This repairs the current CI failure class while retaining the immutable historical failure record.

## Scoped engineering status

| Scope | Engineering status | Deployment status | Validation status |
| --- | --- | --- | --- |
| S012 / F027 / I227 / T224 — existing standalone reviewer key matches the compiled and standalone PRE reviewer fingerprint | ENG_CLOSED scoped at `9b333855`; exact candidate CI at `2453c73a` green | DEPLOY_PENDING; PR #997 remains draft and unmerged | VALIDATION_PENDING; no live settlement or scientific outcome claimed |
| S007 / S008 / S011 / S037 / F048 / I109 / T103 / C001 / C003 — shared native and conditional POST read cleanup | ENG_CLOSED scoped at exact candidate `2453c73a` | DEPLOY_PENDING | VALIDATION_PENDING for operational evidence; no production fault inferred |
| S037 / S008 / S011 / F048 / I215 / T212 and I227 / T224 / C001 / C003 — readiness snapshot and one-time rollback cleanup | ENG_CLOSED scoped at exact candidate `2453c73a` | DEPLOY_PENDING | VALIDATION_PENDING for production evidence |
| S009 / S011 / F007 / F034 / F046 / I210 / T207 / C009 / C010 — combined exact release metadata acquisition | ENG_CLOSED scoped at exact candidate `2453c73a` | DEPLOY_PENDING; generic owner adoption and coordinated release remain open | No paid or scientific acceptance implied |
| S008 measured N+1 work; S011 linked source-to-PRE-to-Packet-B-to-POST denominator | ENG_OPEN only for a specifically evidenced remaining hotspot; prior tested scopes stay closed | DEPLOY_PENDING where candidate adoption applies | VALIDATION_PENDING actual linked evidence |
| S012 / F007 standalone T6 signed source/task custody, full publication/runtime integration, and source-bound POST settlement | ENG_OPEN | DEPLOY_PENDING | VALIDATION_PENDING |

## Demonstration readiness and next work

The candidate is **not ready for a paid demonstration**. The standalone no-T24 publisher path still explicitly holds with `STANDALONE_T6_REVIEW_AND_PUBLICATION_INTEGRATION_REQUIRED`; signed custody, runtime publication integration, protected deployment/readback, and actual lawful settlement evidence remain open. A green nonpaid exact-head CI result is implementation evidence only.

Continue the existing Phase 5B goal and current registers. Next engineering work is the narrow standalone T6 publication/runtime integration using the already reviewed policy and protected actors, plus any concrete remaining S008 hotspot only after identifying and measuring it. Preserve honest missingness, existing lawful source/cutoff/identity protections, STOP/no-replay, paid routes disabled, and the existing Packet A/B and amendment plans. Do not add another architecture or broaden scientific scope. No production database changes, paid provider requests, merge, draft promotion, or publication occurred in this checkpoint.
