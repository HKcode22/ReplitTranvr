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

## Verified predecessor and independent original fragment commitment

**Dec4 S008/S012 F007/F026/F027/F042 I227/T224 C003/C009 — independent original fragment commitment:** #1010 predecessor `280e5dbd33bbb3722228799f8108b04a414778b9` completed all four applicable hosted checks successfully (source diagnostics 145045215113, conditional Stage14 PG16 145045214684, V6 callback 145045214787, T24 independent witness 145045214706). Preparation-before-insert and INSERT RETURNING scope ENG_CLOSED, DEPLOY_PENDING. Executable successor `29a057774ad1a0ba3ccca938a87a769f304b8feb` creates the canonical standalone T6 Packet B fragment in the existing independent field-proof issuer before roster signing and binds its original random packet/row UUIDs and canonical digest into that signed proof. Stage14 reconstructs exact bytes from verified actual source features and rejects drift before insert; no extra provider, raw copy, table, role, secret or query. Existing legacy/native/witnessed paths stay compatible. Existing real PG16 and signed-proof regressions extended. CODE_COMPLETE_TEST_PENDING for this new scope; full standalone three-signature observation issuance and protected custody publication caller remain ENG_OPEN. No paid, production or scientific closure; prior exact green heads retained.

The V6 candidate source pin is updated to the exact executable successor above. Existing protected publisher/reader and original expiry remain unchanged. The previous candidate's successful CI is not evidence of the new candidate's CI or production adoption.

### Candidate CI fixture correction
- 5950c256: V6 verify-only and conditional Stage14 PG16 checks passed (145057220023, 145057219922); disposable-only regression job 145057220740 exposed `selectedTNativeUtc is not defined` in the new offline fixture. Correct the permit's field mapping to the existing declared `selectedNativeTUtc`; no executable runtime change or relaxed assertion. Exact successor CI pending. No production changes.
