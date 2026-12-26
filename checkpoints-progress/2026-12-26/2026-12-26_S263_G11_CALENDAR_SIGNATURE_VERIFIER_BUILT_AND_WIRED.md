# S263 — G11 calendarSigned verifier built and wired (Dec 26 UTC)

Parent `1bf2c6f1f098df73ea2702b958f3bab46f8c2800`. Continuation of S260-S262.

## What was built

Same pattern as the seed witness (S260):
- `server/collection/cycle2-calendar-signature.mjs` (new): pure Ed25519
  signature verification over a canonical preimage of the exact calendar
  draft digest and manifest draft digest. `verifyCalendarSignature()`
  optionally rejects a signer whose fingerprint matches a caller-supplied
  exclusion list; by default it excludes no one, since a calendar
  sign-off is not inherently required to be independent the way the seed
  witness is.
- `scripts/uv022-owner-calendar-sign.mjs` (new): owner-runnable assembler,
  same CLI pattern as the seed-witness and POST-review assemblers.
- `scripts/uv022-cycle2-review-candidate.mjs`: added an optional fourth
  parameter `calendarSignature` to `buildActualCycleTwoReviewCandidate()`.
  When supplied and valid, `calendarSigned` and
  `calendarSignerFingerprintSha256` in the receipt reflect the real
  verification result. Omitting the parameter preserves exact prior
  behavior (verified: `calendarSigned: false` unchanged with no fourth
  argument).

## Verified locally before commit

- `node --check` on all three files.
- No-signature call: `calendarSigned: false`, byte-identical to before.
- End-to-end test with a throwaway Ed25519 key: signing the real current
  calendar-draft and manifest-draft digests and feeding the result back
  in flips `calendarSigned` to `true` with the real signer fingerprint.
- `node --test tests/uv022-static-integrity.test.mjs`: all 9 cases pass
  unchanged.

## Status across all four originally-missing G11 flags

| Flag | Status |
|---|---|
| `independentSeedWitnessVerified` | Verifier built (S260), real owner signature applied (S261) |
| `providerRightsVerified` (`rightsApproved`) | Verifier built and wired via real digest reuse (S262) |
| `calendarSigned` | Verifier built and wired this step; no real signature applied yet |
| `predecessorAuthorityTailVerified` | Not an engineering gap -- Cycle 1 does not finish until `2026-12-27T04:00:00.000Z` (S262 finding) |
| `currentQuotaVerified` | Not an engineering gap -- needs a real current fact from the owner's own provider account, not derivable from any committed file or database read |

No DB write, no provider call, no paid authority, no production
mutation.
