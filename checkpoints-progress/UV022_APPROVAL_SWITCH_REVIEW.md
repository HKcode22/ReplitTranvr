# UV022: review of the 18 collection approval switches (item 73)

2026-12-30. A proposal for Cycle 3. Nothing is changed for Cycle 2.

These are the 18 switches `scripts/uv022-switch-check.mjs` requires. The grouping below is by what each
switch is named for. **Each "merge" still needs its readers in the code traced before anything is
removed**, so none is removed here.

| Protects | Switches | Proposal |
|---|---|---|
| Provider rights | `V39_PHASE5_SOURCE_RIGHTS_APPROVED` | Keep |
| Money | `V39_P5_SEVEN_REST_BUDGET_SIGNED`, `V39_P5_REST_UNIT_PRICE_APPROVED` | Keep the signed budget; put the unit price inside it so one signature covers both |
| Frozen study design | `V39_PHASE5_FREEZE_SIGNED` | Keep; the standing approval can carry it |
| Database permissions | `V39_P5_SOURCE_DB_ROLE_REVIEWED`, `V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED` | Keep the readback check; let a passing readback set it, not a person |
| Stop switch | `P5_CD_GH_PRE_STOP` | Keep |
| Turning a job on | `V39_PHASE6_PROCESS_ARMED`, `P5_CD_GH_PREPARE_ARMED`, `P5_CD_GH_PRE_ARMED` | Merge candidate: one armed switch beside the stop switch |
| Saying again that the owner approved | `V39_P5_SOURCE_OWNER_APPROVED`, `V39_P5_POST_OWNER_APPROVED`, `P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED` | Merge candidate: covered by the signed standing approval |
| Reviews and transport | `P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED`, `P6_PRIVATE_SOURCE_TRANSPORT_APPROVED`, `P6_PRIVATE_POST_STORED_REVIEW_APPROVED`, `P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED`, `P6_PHASE7_POST_RECOVERY_APPROVED` | Merge candidate: one per paid path, bound to the reviewed file's digest |

If all merges hold, 18 switches become about 8. The digest approvals for input lists, outcome review and
association review are separate from these 18 and each binds a particular file: keep them.
