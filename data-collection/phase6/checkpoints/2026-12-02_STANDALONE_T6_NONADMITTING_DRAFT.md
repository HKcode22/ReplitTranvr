# S012 / I217 / T214 — Prospective independent T6 conditional PRE-derived draft

## Actual source slice

PR #997 draft exact predecessor `1e04b1fd259d6ff3e8092ee661f7c8004e6bb35c` based on stable #996 `57cf3d152f235362f8c4a765068065e1038f214e`. In existing `phase7ConditionalScheduleSettlement_v39.ts`, export `prepareP7StandaloneT6ConditionalPreDraft` using the *existing* standalone no-T24 review decision `decideP5LaterPreEvidencePath`. It requires independently reviewed prospective standalone protocol, exact reviewed source response/native T semantics, original one-row T6 durable fragment verified against contract and expected profile, group UUID, and unchanged original packet hash. It emits a deterministic, separate, **non-admitting** single-T6 derived PRE draft with original feature buckets, opaque row ID, cohort/split/missingness and all physical labels null/censored. It contains no source response hash, source mapping, original identity, POST value, new physical label, provider action or database action.

This is not a signed PRE/POST receipt, cryptographic verification of a reviewer, actual missing-T24 query or settlement writer. An upstream protected reader must independently verify actual source custody and missing T24 in a real SERIALIZABLE transaction. The draft flags `postReceiptAuthenticatedHere:false`, `approvedForDurableStorage:false`, `settlementAuthorized:false`, `databaseWrites:0`. It has a distinct `prospective-standalone-t6-conditional-pre-draft.v1` schema, and the existing V0116 paired bundle validator rejects it (no covert acceptance). Neither V0116 migration nor existing witnessed-only signed policy is modified.

## Regression coverage and acceptance

T214 adds synthetic tests to the existing `phase7_final_group_assembly_v39.test.ts`:
- single T6 no T24, preserve original PRE row/features/missingness/UUID/cohort/split/physical-label censorship, zero writes or provider GETs;
- deterministic packet hashing, no original SHA appearing in candidate, legacy paired validator refusal;
- missing/aliased standalone protocol, forged T24 witness, wrong source/native review and absent review refuse;
- wrong contract/profile/fragment hash, malformed group, forged physical label, T24 instead of T6, duplicate rows refuse.

Actual hosted Vitest and disposable PG16 have NOT yet been executed on successor; I217/T214 remains CODE_COMPLETE_TEST_PENDING, DEPLOY_PENDING. Do not claim S012 complete. Required next implementation: distinct future-only signed T6 PRE/POST receipt and baseline, independent actual frozen source review, scoped SQL without T24 proof, separate approved sink constraint/writer and independent durable readback; then production evidence under an explicitly prospective authorized cohort. S024 15/5-minute future-only windows, S009 deployment and S014 Packet B parity remain separate unclosed scopes. No new failure family or simplification ID. Canonical counts now 60 F/217 I/214 T/10 C/38 S, 23 narrow F CLOSED and 37 NOT_CLOSED.

## Safety and production

Keep #996 and main unchanged, #997 draft. No Codex, Replit Agent, paid provider, new role/secret/gate, production Postgres write, historical policy widening, physical-label fabrication or retrospective replay. Do not remove necessary custody verification merely to make CI green.

## Exact-head regression repair and additional actual PostgreSQL test

Predecessor `3f042e814b95cbb8931b0724ea0a5e135d283942` completed T214 functional synthetic tests in the [disposable-only run](https://github.com/HKcode22/ReplitTranvr/actions/runs/46997454385/job/143880627591): 64/64 executed green. The [fixed-metadata-only job](https://github.com/HKcode22/ReplitTranvr/actions/runs/46997454509/job/143880628522) failed at `npm run check` with exact TypeScript TS2345: the runtime-checked `fragment.groupId` string was not narrowed to the UUID-template type expected by `createPhase7DerivedReleasePacket`. Fixed the type at that single call *after the existing v4 UUID guard*, without changing runtime behavior, source authority, or any deadline. This is a test-detected code defect in I217/T214, not a new F family.

Expanded T214 in the existing disposable PostgreSQL16 V0116 test: construct a prospective single T6 PRE-derived draft from the reviewed standalone-only tier; assert it has zero paid/DB actions, no outcome; attempt the exact derived bytes via the existing restricted INSERT and require SQLSTATE 23514 (shape constraint), verify unchanged row count and installed catalog. This proves no accidental admission into the historical paired V0116 store, even with a real PG16 and restricted writer. Live source, signatures and future dedicated settlement remain outside this negative test. Hosted exact-head TypeScript and PostgreSQL verification still pending for the correction.

## Dec 2 — follow-up integrity hardening, existing I217/T214 only

Source inspection identified a real in-memory integrity defect in the **non-admitting** T6 PRE-derived draft: the packet factory freezes its outer object but not `packet.rows`, the row, the nested feature/label/missingness maps, or draft metadata. An object returned with a reviewed digest could therefore be mutated by a subsequent consumer after that digest was computed. On #997, the existing draft now freezes its copied row and scalar maps, packet row array, and the standalone/conditional metadata before returning. T214 adds an exact regression asserting that mutation attempts fail, the packet hash remains stable, and admission/settlement remain false. This does **not** create a new F/I/T family, alter the signed historical policy, admit data, or authorize provider/DB calls. The previously green original I217/T214 scope is not reopened; this additional successor hardening requires its own exact-head hosted tests before being marked verified. S012 independent signed T6 POST and separate settlement remain **ENG_OPEN**.

## Dec 2 exact hosted closure for I217/T214

The immutability follow-up is `ENG_CLOSED` for the isolated, non-admitting draft scope at exact #997 head `f46bfe8d427710f61d5698469c1ae94d316ac18d`. Its V0116 disposable PostgreSQL16 regression [144068600430](https://github.com/HKcode22/ReplitTranvr/actions/runs/47052779864/job/144068600430) passed 15/15, and Offline Safety [144068600090](https://github.com/HKcode22/ReplitTranvr/actions/runs/47052780127/job/144068600090) passed 11/11. Exact PR CI completed 55 successful checks, 33 intentional skips, zero failures or pending. The exact tests prove the standalone T6 draft is rejected by the existing paired store constraint and that its nested data cannot be mutated after hashing. They do not prove any actual T6 source review, signed POST receipt, durable standalone settlement, production write, or scientific acceptance. S012 remains `ENG_OPEN` at those separate receipt and settlement boundaries.
