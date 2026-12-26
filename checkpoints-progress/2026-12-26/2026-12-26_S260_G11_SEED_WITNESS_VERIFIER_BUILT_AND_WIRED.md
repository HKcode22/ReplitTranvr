# S260 — G11 real engineering gap closed: independent seed witness verifier built and wired (Dec 26 UTC)

Parent `a755622951c6c0b101d13f9c04f9e078b98315f0`. Continuation of S258's
review-candidate compile and the owner's "continue, your decision" direction.

## What was actually missing

`independentSeedWitnessVerified` was hard-coded `false` in three places in
`scripts/uv022-cycle2-review-candidate.mjs` with no verification mechanism
anywhere in the codebase to ever set it `true` -- unlike G10, where the real
verifier (`inspectDetachedPostReviewForCustody`) already existed and only
needed real owner key material. This was a genuine missing-engineering gap,
not an owner-permission gap.

## What was built

- `server/collection/cycle2-seed-witness.mjs` (new): pure Ed25519 signature
  verification over a canonical preimage of the frozen seed, geometry
  digest and frame digest. `verifyIndependentSeedWitness()` requires the
  witness's key fingerprint to differ from every fingerprint in a
  caller-supplied `excludedSignerFingerprints` list, so the same key that
  signed a G10 POST review cannot also witness its own seed. No DB access,
  no provider call, no seed generation or draw logic -- it only proves
  whether a signature is valid and independent of named excluded signers.
- `scripts/uv022-owner-seed-witness-assemble.mjs` (new): owner-runnable
  assembler, same pattern as `uv022-owner-post-review-assemble.mjs` --
  takes a witness's real Ed25519 private key PEM plus the seed/geometry/
  frame digests, signs, and self-verifies via the real verifier above
  before printing the wire bytes.
- `scripts/uv022-cycle2-review-candidate.mjs`: added an optional second
  parameter `witnessAttestation` to `buildActualCycleTwoReviewCandidate()`.
  When supplied and valid, `independentSeedWitnessVerified` and
  `witnessFingerprintSha256` in both `manifestDraft` and `receipt` reflect
  the real verification result instead of a hard-coded `false`. Omitting
  the parameter preserves the exact prior behavior (verified: calling with
  no second argument still returns `independentSeedWitnessVerified:false`,
  byte-identical to before this change).

## Verified locally before commit

- `node --check` passes on both new files and the edited compiler.
- End-to-end test with a throwaway Ed25519 key: assembling an attestation
  and feeding it into the compiler flips `independentSeedWitnessVerified`
  to `true` with a real `witnessFingerprintSha256`.
- Negative test: a witness key matching an excluded fingerprint is
  correctly rejected with `WITNESS_NOT_INDEPENDENT_SAME_KEY_AS_REVIEWER`,
  never silently passed.
- `node --test tests/uv022-static-integrity.test.mjs`: all 9 cases pass
  unchanged -- no reviewed-exception list needed updating for either new
  file.

## What this does NOT decide

This script does not decide *who* may witness the seed, and does not
assert independence beyond "a different key than the ones already named as
excluded". Genuine independence -- a real second party, distinct from
whoever assembled the G10 POST review -- remains the owner's decision, not
something this code can manufacture. If the owner signs with the same
judgment and incentives as the reviewer, the check still runs correctly,
but the real-world independence it is meant to represent is weaker; that
tradeoff was surfaced to the owner explicitly before this step, not
decided silently here.

No server/collection production reader (`pre-attestation.mjs`,
`production.mjs`, etc.) was touched. No DDL, no database write, no
provider call, no paid authority.
