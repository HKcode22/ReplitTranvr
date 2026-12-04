# Dec 4 — existing Stage14 PRE fragment preparation and insert identity

## Exact predecessor and scope
- #1009 exact `46a0fcf451a60c70a2079504fcbe808802ecd45b`: 8 successful checks, 4 intentionally skipped, zero failures or pending. Existing V0106 custody writer/reader ENG_CLOSED scoped; DEPLOY_PENDING. Runs 47331041548, 47331041607, 47331041469, 47331041486, 47331041982.
- S008/S012 F007/F042 I227/T224 C003/C009: CODE_COMPLETE_TEST_PENDING for this successor only. No new identifier, workflow, role, migration, provider, authorization or collection request.
- The real Stage14 writer previously inserted PRE, reread its ID, then prepared random Packet B bytes. This successor validates and prepares the canonical fragment first, then uses the existing PRE INSERT with RETURNING id::text AS id, without a second identity query; it passes the same bytes to the existing protected persistence function. The distinct post-COMMIT snapshot and fragment readbacks, source/rights proof, SERIALIZABLE transaction, original expiry, cutoff and lease fences are preserved.
- Existing row-count insert callers retain their SQL and privilege requirements. A conflict is not a new insert; ambiguous or invalid RETURNING result fails closed. Independent readback must agree with the returned ID.
- Existing real PG16 conditional standalone/witnessed Stage14 tests now assert a rejected incomplete field proof consumes no snapshot sequence identity. Existing durable row/link and readback checks remain.

## Still open
- This is preparation before the database insert, NOT independent pre-transaction issuance. The future source actor must create, independently review and deliver the exact original canonical fragment plus Stage14 task binding; Stage14 must consume that same reviewed packet without regenerating its identifiers. Do not sign an already-issued packet retrospectively or weaken the issued-at predicate.
- #1007–#1009 adoption, fresh stacked candidate CI, deployed V0106 publication, genuine paid scientific proof, operations acceptance and unchanged overall register counts remain separate. No production changes or paid GO. 

## First exact-head CI and existing V6 source pin
- Initial executable candidate `4a36536883c450c85971d3ba0e2fef706820041c`: actual-independent-t24-pre-commit-witness job 145043706972 and conditional-query-owner-real-pg16 job 145043706764 passed. Callback verify-only job 145043706386 correctly held EXECUTABLE_DRIFT_AFTER_PIN. The candidate-only .replit build pin changes from `43bceeef8778977d3f91c3fe6b7a9e7cdc98103f` to this exact executable commit; no wrapper or executable change in this pin-only successor. Final exact-head CI remains pending; no callback publication or production pin mutation.
