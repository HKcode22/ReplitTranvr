# S024 staged SQL timing profile preview — December 2

## Scope

This is an additional S024 engineering slice on draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997). It does not change V0087/V0092 claim windows, V0088 Stage14 admission, the signed historical study, or any existing queue row.

The staged V0123 migration creates an immutable prospective timing-profile table keyed by the exact manifest hash and storing the protocol and profile hashes. It accepts only the current prospective proposal: 900 seconds for T−24h, 900 seconds for T−6h, 300 seconds for T−90m, and a 2-second commit margin. The migration inserts no profile row and grants the PRE writer no table or preview-function access.

Its SQL preview function checks all three hashes, computes the nominal horizon cutoff and proposed open/margin boundaries, reports observed lead, and always returns `admission_authorized=false`. A profile digest is an identity check, not a signature or independent review.

## Verification

- The SQL regression passed on an isolated local PostgreSQL 14 instance using minimal V0087/V0092 interface stubs. It covered T6, T24 and T90 geometry, the exact 2-second boundary, profile hash mismatch, immutable rows and denied PRE-writer privileges.
- The existing V0092 disposable PostgreSQL 16 workflow passed on PR #997 head `47a44ac4` (run [47052322255](https://github.com/HKcode22/ReplitTranvr/actions/runs/47052322255), job 144067053104). This verifies the staged migration and SQL test in disposable PG16, not production or real V0087 queue admission.
- `npm run check`, `git diff --check`, and the focused recovery-register/progress-report suites passed locally (26/26). The initial exact-head diagnostic job exposed one T219 path-reference mismatch (76/77); the corrected exact #997 head `f46bfe8d` passed the diagnostic job, the full exact-head check census (55/55 successful, 33 intentionally skipped), and disposable PG16 run [47052779764/job 144068601512](https://github.com/HKcode22/ReplitTranvr/actions/runs/47052779764/job/144068601512), with `P5_CD_V0123_S024_PROTOCOL_BOUND_SQL_PREVIEW_PG16_PASS_NO_ADMISSION`.

## Remaining S024 boundary

S024 remains `ENG_OPEN`. No actual reviewed prospective manifest or signed profile exists here. The SQL preview is not connected to claim selection, the Stage14 writer, or the database-clock waiter. A later reviewed successor must bind the profile through all those paths while preserving cutoff, source availability and commit-margin checks. No production migration, timing change, provider request, or paid action was made.

## Verified-review trace extension — December 2

The staged profile now also stores the review digest and reviewer-key fingerprint that the TypeScript verifier has already verified, and the SQL preview returns those values for traceability. Both fields require lowercase SHA-256 form and remain covered by the immutable-row trigger. PostgreSQL does not authenticate the signature; V0123 still seeds no profile and leaves the PRE writer without profile or preview access. The expanded disposable PG16 regression also rejects malformed review metadata while preserving the non-admitting result.

This extension is tracked separately as I223/T220 because the earlier I222/T219 boundary and geometry coverage had already been closed. Exact PR #997 head `7d2b93e558ca0e867db707f4367090f3254813fa` passed all 55 executed checks, with 33 intentionally skipped and zero failures or pending. The disposable PostgreSQL 16 job [47062311321/144100581724](https://github.com/HKcode22/ReplitTranvr/actions/runs/47062311321/job/144100581724) passed V0123 install and preview checks; the V6 build job [47062311191/144100579636](https://github.com/HKcode22/ReplitTranvr/actions/runs/47062311191/job/144100579636), fixed-metadata job [47062311381/144100582858](https://github.com/HKcode22/ReplitTranvr/actions/runs/47062311381/job/144100582858), and Offline Safety job [47062311287/144100582636](https://github.com/HKcode22/ReplitTranvr/actions/runs/47062311287/job/144100582636) also passed. This closes only the staged trace-metadata and SQL preview test scope; no production migration, runtime admission, or scientific acceptance is implied.
