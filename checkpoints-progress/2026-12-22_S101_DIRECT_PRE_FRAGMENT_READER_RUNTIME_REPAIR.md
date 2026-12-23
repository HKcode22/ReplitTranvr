# S101 — Exact existing direct PRE reader compatibility

December 22, 2026 Pacific / December 23 UTC. Parent 1066ec1480b80b1226d90f0ca7b7771386dfaeca. S100 owner shell receipt stopped after successful environment-scope PRE secret write and artifact download message, but actual subsequent protected operations are verified independently; no need to redo S100.

## S101 — LIVE S098 PREPARE SUCCESS; NATIVE PRE DIRECT READER FIX (December 22 Pacific)

S098 [CI #51241821005](https://github.com/HKcode22/ReplitTranvr/actions/runs/51241821005) all four PASS. Although the owner's pasted S100 shell transcript ended at artifact download, independent actual [protected audit #51245698484](https://github.com/HKcode22/ReplitTranvr/actions/runs/51245698484) verified SOURCE/PRE configured catalogs MATCH; [root #51245832566](https://github.com/HKcode22/ReplitTranvr/actions/runs/51245832566) dispatched all three on 1066ec1. [PREPARE #51245882126](https://github.com/HKcode22/ReplitTranvr/actions/runs/51245882126) returned NO_DUE_WORK successfully; SOURCE #51245882103 no due/no GET; PRE #51245882081 failed with redacted exception. S101 fixes deterministic direct-login constructor conflict with the existing verified Phase7 PRE reader and adds real PG16 direct-role commit/readback coverage. New exact-head CI and guarded release adoption pending. Do not repeat V0130 or approvals. [S101 checkpoint](2026-12-22_S101_DIRECT_PRE_FRAGMENT_READER_RUNTIME_REPAIR.md). No verified paid original or scientific PRE yet; POST scope separate.


### Reproduction and correction

Actual S098 PRE run 51245882081 job 158293252918 refused with UNCLASSIFIED_REDACTED. Exact protected catalog audit 51245698484 job 158292644087 confirmed all four PRE aliases incl FRAGMENT_READER, so no new grant required. roles.mjs maps FRAGMENT_READER to exact direct login/group phase7_pre_reader_prod20261120, as actual owner provisioned. pre-queue.mjs line 200 had a contradictory fragmentReaderLogin!==P7 gate. With the verified role-plan login, that check necessarily rejects construction; not asserted to be the sole reason for the generic live exception. Accept direct identity only on separate pool from PRE writer. Retain original checkout/role catalog, checkedTransaction read-only actor/login/flags and exact committed bytes/cutoff/source-expiry checks. No new SQL authority.

Tests: add direct-login idle queue and wrong-port/foreign-login rejection; change actual disposable authentic SQL queue fixture to use existing direct login with no writes to fragment table, exercise real prior committed PRE/readback/lost ACK and no-replay path. Existing POST grouped fixture retained. Add exact nonsecret PRE_QUEUE_CONFIG and RESTRICTED_ACTOR labels. New CI pending. Separate POST/research readers still contain legacy group-login inequality checks; do not claim those lanes commissioned. Future changes need specific reproduction and applicable role plan, not a global gate. No production DB mutations, no new signer, no new provider, no main/pilot changes. Retention independent.

### Adoption

Fresh S098 role-plan artifact is available from run 51245698484. Preserve catalog/role contract and old trust; only current executable pin changes after exact S101 CI. Do not repeat already successful commissioning. Automatic relay will defer new HEAD until its exact pin is updated. Connector lacks protected secret/variable/dispatch writes. No extra owner confirmation.
