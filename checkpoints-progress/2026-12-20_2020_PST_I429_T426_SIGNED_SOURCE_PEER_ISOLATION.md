# 2026-12-20 Pacific — I429/T426: a held unrelated source shard must not block an authenticated selected one-use original

## Observed source implementation hazard (engineering, not a new historic root-cause claim)

I428's new branch paid child initially required `signed.heldShards===0` from the existing reviewed `readProductionSignedSourceBatch`. That field **counts all unavailable signed SOURCE registry shards**, even when exactly one selected, externally signed query was fully independently authenticated. This could recreate UV020's optional-peer coupling in the clean-branch paid path: an unrelated expired/held SOURCE registry would block an independently eligible original although the immutable selected packet and physical binding remained valid. This is a reproduced code predicate, **not proof** that any of the 535 historic SOURCE workflow failures were caused by this new UV022 branch-only code.

## Implementation and proof

- I429 adds `selectExactAuthenticatedSourceBatch` to the existing `uv022-branch-source-runtime.mjs`. It requires **exact one** previously verified signed packet and matching requested digest/physical binding, zero `rejected`, zero `conflictingMembers`, provider calls 0, DB writes 0, bounded source response/persistence window and an authenticated review deadline. A held count from unrelated source peers is preserved but does not veto this exact one member.
- The actual physical SOURCE admission still calls `readProductionSourceAdmission` before original V0080 prearm and again at live dispatch, with current source/rights/STOP/budget and **unchanged** primary-expiry hard-due guard. No relaxed shared paid safety requirement, no new provider/DB/policy/approval, no retry/alternate query and no manual dispatch.
- T426 includes positive one selected/three unrelated shard holds, and negative rejected selected packet, conflicting same source identity, duplicate selected packet, fabricated or mismatched query digest, invalid time bound, failed source status, and nonzero provider/DB writes.
- Scope remains clean branch only. Prior candidate exact CI [#50725329522](https://github.com/HKcode22/ReplitTranvr/actions/runs/50725329522) was running while this fix was implemented; this follow-up exact head must have its own four-job CI. No staging/production cutover or live actual SOURCE evidence claimed.

The source job is still a **manual single-original paid candidate**, not the live branch-owned independent recurring worker; current reviewed exact-code role plan/stable signed trust and lawful prospective source scope are independently required at Stage B before any paid GO. Continue protected-role readback, due-retention/backup and T6 PRE actor commissioning independently; no optional feature or POST peer should globally veto lawful T6.
