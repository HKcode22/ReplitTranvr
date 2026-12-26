# S262 — G11 rightsApproved wired via real digest reuse (Dec 26 UTC)

Parent `030d82fd78cabf9330d06d9c6d9dab8206c889a6`. Continuation of S260/S261's
witness work, working through the remaining `manifestDraft`/`receipt` flags.

## What was wired, and why it needed no owner key

`rightsApproved` (manifest) / `providerRightsVerified` (receipt) were
hard-coded `false` with no verification path anywhere. Unlike the seed
witness, this one needs no new signature: it reuses the real
`CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md` document the
owner already confirmed (S254) as the final, real AeroDataBox rights
review -- the same document G10 pins. Added an optional third parameter
`rightsReviewSha256` to `buildActualCycleTwoReviewCandidate()`. When
supplied, the function hashes the real file on disk and sets
`rightsApproved` to `true` only if the digest matches exactly.

This code never decides on its own that the rights review covers Cycle
2's usage pattern -- it only proves a digest match against a document the
owner already named. That business judgment (does the same rights grant
cover C2 the same way it covers G10) is still the owner's to make.

## Verified locally before commit

- `node --check` passes.
- No argument (backward compat): `rightsApproved: false`, unchanged.
- Real digest `0e921e6e945637d8eaae52a7e523de3da6b11b7c21124e6b807de993dd849e13`
  (the file's current real sha256): `rightsApproved: true`.
- Wrong digest (64 `f` characters): `rightsApproved: false`, correctly
  rejected -- not a rubber stamp.
- `node --test tests/uv022-static-integrity.test.mjs`: all 9 cases pass
  unchanged.

## Still open for G11

`predecessorAuthorityTailVerified`, `currentQuotaVerified`, and
`calendarSigned` remain `false` with no backing mechanism yet.
`currentQuotaVerified` needs a real, current fact from the owner's actual
provider account (their live AeroDataBox plan/quota state) -- not
something derivable from committed files or a database read, so it is
genuinely owner-only, not an engineering gap. `calendarSigned` can likely
be wired the same way as the seed witness (a real owner/independent
signature over the calendar draft) -- next candidate for the same
assembler pattern. `predecessorAuthorityTailVerified` needs investigation
into whether Cycle 1's actual tail state is checkable read-only against
production, similar to G14's finding, or whether it is also structurally
post-something.

No DB write, no provider call, no paid authority, no production mutation.
