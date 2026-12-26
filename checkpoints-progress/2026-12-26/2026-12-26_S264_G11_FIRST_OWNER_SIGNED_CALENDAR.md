# S264 — G11 first real owner-signed calendar, and a real combination finding (Dec 26 UTC)

Parent `75b62ab3e13dc57110c4ae0b3c5164a089ddf02e`. Continuation of S263's
calendar-signature verifier.

## What the owner did

Generated a real Ed25519 keypair in their own Replit Shell
(fingerprint `36cd0bb1aa0f6b7b73c19737db709b1111caf9ffac1b562bb64522a13b600617`
on the second attempt -- the first key, fingerprint
`efae5f88ae66c5484feba234ba394be10834977683a4af00ed1284379f698eec`, was
also validly signed but superseded). Ran
`scripts/uv022-owner-calendar-sign.mjs` against the real current calendar
draft digest (`18651d8695d31efa5a4e339dbfcb1e57b62cf5d9aaaeeb05124d6d38e4706969`)
and manifest draft digest (`e6ad94463f1cf9061357b9391e3b253f7e55637d72fb00fba885961aa520af02`).
Private key never left the owner's shell.

## Verified in isolation

Fed the real signature into `buildActualCycleTwoReviewCandidate(root,
undefined, undefined, calendarSignature)`:

```json
{"calendarSigned":true,"calendarSignerFingerprintSha256":"36cd0bb1aa0f6b7b73c19737db709b1111caf9ffac1b562bb64522a13b600617"}
```

Real, genuine `true` for the first time, not a hard-coded value. Full
package digest `1c7d70700d7408ee1be465ca4161f512c1245bba039ea85ed8adf681a150a694`.

## Real finding when combining with S261's seed witness and S262's rights

Attempted to call the builder with the witness attestation, the rights
digest, AND this calendar signature together, to see all three flags
`true` at once. It correctly threw `UV022_CALENDAR_SIGNATURE_SIGNATURE_INVALID`.

Root cause, and why it is correct behavior, not a bug: `manifestDraft`'s
own bytes include `rightsApproved` and `independentSeedWitnessVerified`.
Adding those two flags changes `digest(manifestDraft)`. The calendar
signature was made over the manifest digest as it stood *without* those
two flags applied, so once they are added the digest shifts and the old
signature no longer matches the new manifest bytes -- exactly the
behavior a signature over exact bytes should have. It is not safe to
"patch around" this: doing so would mean accepting a signature over
content the signer never actually saw.

Practical implication: the calendar must be signed *last*, after the
witness attestation and rights digest are both already applied, using the
manifest digest that results from `buildActualCycleTwoReviewCandidate(root,
witnessAttestation, rightsReviewSha256)` (no calendar signature yet) as
the real `manifestSha256` input to the calendar-signing step.

## Combined result

The owner re-signed with the correct combined manifest digest
(`bbeb12340323ecc35f5447c825ed054546e51af14a877bf91dc37b1f78f216f4`,
computed with the real S261 witness attestation and the real S262 rights
digest already applied). Feeding all three real attestations into
`buildActualCycleTwoReviewCandidate()` together produces, for the first
time, all three flags genuinely `true` in one package:

```json
{"independentSeedWitnessVerified":true,"witnessFingerprintSha256":"822dbc1967ffebd7ab7392426e89bc657fcb303fa6b762f727ef9824d0042a7c","providerRightsVerified":true,"calendarSigned":true,"calendarSignerFingerprintSha256":"36cd0bb1aa0f6b7b73c19737db709b1111caf9ffac1b562bb64522a13b600617","paidGo":false,"providerCalls":0,"databaseWrites":0}
```

Full combined package digest:
`57082b53c09768e17525121293b4ce724b46fe2a76d8c548fb9993745cad6d13`.

Still `false`: `predecessorAuthorityTailVerified` (Cycle 1 hasn't finished
yet) and `currentQuotaVerified` (needs a real fact from the owner's own
provider account). `paidGo` remains `false` throughout -- this combined
package is still, correctly, not an authorization to spend or dispatch
anything.

No code changed in this step. No database write, no provider call, no
paid authority, no production mutation.
