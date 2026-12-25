# S195 — relay defers UV022 children whenever branch head differs from the pin; S194 claim corrected

Date: 2026-12-25, about 02:35 UTC (about 18:35 PST on 2026-12-24).
Deadline: 2026-12-24 23:59 PST (= 2026-12-25 07:59 UTC). About 5.4 hours remain.
Pin before this checkpoint: `165ffd7ba4fcfa652e64a1893e91c96b08df1aab` (S193).
Branch head before this checkpoint: `dcbb493ee` (S194, doc-only).

## 1. Correction to S194

S194 section 3 said doc-only pushes leave the relay children running at the pinned SHA, and
that this would be verified after the push. Both parts were wrong.

Relay code, `TravnrClockRelay/isolated/independent-wake.mjs`:
- Line 10: `UV022_REF = "phase6b/uv022-clean-restart"`.
- Lines 124-129, route `UV022_BRANCH`: reads the live branch head
  (`/git/ref/heads/phase6b/uv022-clean-restart`). If that head differs from the approved pin
  (`TRAVNR_UV022_APPROVED_BRANCH_SHA`), it returns
  `UV022_BRANCH_PIN_UNVERIFIED_DEFERRED` and dispatches nothing.
- Line 173: when it does dispatch, it sends `ref: "phase6b/uv022-clean-restart"`, the branch
  name, not the SHA.

Consequence, confirmed by evidence: after the S194 push at 02:01:35Z, branch head was
`dcbb493ee` and the pin was `165ffd7ba`. No UV022 branch child has been dispatched since
then. Relay root ticks still succeeded (`51706951106` at 02:08, `51708230276` at 02:18,
`51708347993` at 02:19). Earlier children (`51705690202`, `51705715595`, `51705715799`,
`51705715860`, 01:58-01:59) ran only while head equaled the pin.

**Rule, stated plainly:** every commit on `phase6b/uv022-clean-restart` must be followed by a
pin move to that commit, or the relay stops dispatching UV022 children. Doc-only commits are
not exempt. This is why earlier cycles kept needing rebinds and reinstalls.

## 2. Consequence for the schedule

No paid action occurred. Deferral only stops dispatch of paid-capable UV022 children, and no
GO was given. The protected pin is the only control that admits children. Leaving the pin
behind head is therefore a stop, not a leak. It still halts scientific work until the pin
is rebound, so this checkpoint's head is pinned in the same cycle.

## 3. Decision

Keep the branch as the single release line. Cut the next pin at this checkpoint's head:
exact-head four-job CI, relay pin move, owner code-pin rebind, fresh no-paid census, new role
plan candidate, owner install. Nothing is pushed to the branch after the pin without another
release cycle.

Proposal for the owner (not implemented): put checkpoints on a separate non-release branch,
for example `phase6b/uv022-checkpoints`, so documentation never moves the release head. This
needs an owner decision because the master prompt forbids unnecessary UV022 sub-branches.

## 4. Verification of the owner-side signer check

The fingerprint command that will be given to the owner for the PRE attestation key was
tested locally with a throwaway Ed25519 key:
`openssl pkey -pubout -outform DER | openssl dgst -sha256 -r` matches the node
`createHash("sha256")` over `createPublicKey(...).export({type:"spki",format:"der"})`, which is
`server/collection/association.mjs:16` (`fp`). The check is therefore the same value the
verifier computes.

## 5. Attestation signer status (G14)

`scripts/uv022-pre-attest-execution.mjs` (`preAttestSignerSeparated`, line 40) and
`server/collection/association.mjs:64` require the attestation key's public fingerprint to equal
`preReviewerFingerprintSha256` inside the independently reviewed association policy. A key
generated on the owner's machine cannot match that value. The correct owner action is to
receive the reviewer's private key through a protected channel, verify its fingerprint against
the policy, then install it. The owner should not generate this key.

The association policy is not present. `UV022_POST_ASSOCIATION_POLICY_SHA256` and
`UV022_POST_REVIEWED_ROUTE_*`, `UV022_POST_SETTLEMENT_*` are absent (variables and protected
secrets listing, this session). `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` is absent. G14
and G10/G15 therefore cannot close from this checkpoint.

## 6. Gate status (unchanged)

No gate closed or reopened. G10, G11, G14, G15, G16, G17 open for owner or independent inputs,
as in S194 section 5.
