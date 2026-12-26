# S270 — G15: signer identities assembled; policy CONTENT confirmed absent (Dec 26 UTC)

Parent `e8057bf6162a0f3d004cd842abffae885acb2006`; this commit is `2104be65e`
plus this file.

## Real, public signer fingerprints now known (SHA-256 of Ed25519 SPKI DER)

| Role in the G15 association policy | Fingerprint |
|---|---|
| POST association reviewer (reuses the G10 reviewer key) | `6d8ced21d7566cba8e3af96e3ab91ac5704dc5e85f90080d6cf33ed44007abb9` |
| PRE association reviewer (new owner-generated key, none existed to reuse) | `3395903a08c8a1988b74df8e55df69e1aa899a787381eb0aa826ad3fc2610aa4` |
| Forbidden: SOURCE day reviewer (from existing `P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64`) | `60538d4035f3bb3132cad7ccd2b459242e5fa9e949aea43cabe974bb29519e67` |
| Forbidden: SOURCE query reviewer (same secret) | `80d59db77bec734d4e34eb43ed8dfa92ceb220a1ef82a8f4a06a55a30e08b5b2` |

All four are distinct, so the `association.mjs` POLICY_ACTORS distinctness
rule is satisfiable. Public-key fingerprints only: no private key, PEM or
other trust field was printed. The owner explicitly directed the readback.

How they were read: the two SOURCE fingerprints were printed from the
existing protected trust probe (workflow run 51938476966, head `2104be65e`).
GitHub log masking replaces every `0` and `1` (one-character approval-flag
secrets), which corrupted the first printout (run 51937648219). From S270
the probe prints `0`->`g`, `1`->`h`; decoded mechanically and shape-checked
(64 lowercase hex). Both workflow copies carry this (the heartbeat file and
the manual census file; S268 first edited only the heartbeat file by mistake,
S269 fixed the manual one, S270 the encoding).

The PRE key's private half stays only in the owner's Replit `/tmp`; it was
never seen by this session. Two PRE keys were generated; only the last
(`3395903a...`) is current. The earlier `76dd0c33...` is abandoned.

## What is still absent (not engineering; not to be invented)

`loadPacketBPolicy` (`server/collection/packet.mjs:87`) requires a full
reviewed Packet B document set: contract (feature dictionary, terms review,
derived-work review, research expiry), reviewed source-transformation profile,
per-field dispositions with review digests, and a review object with
`approvedForPreDurableStorage` and `boundedSameLegLinkApproved`. The
association policy then pins that review, a conditional-policy digest, an
association-rights review digest, and a time window. Repo search finds only
a test fixture (`tests/packet-fixture.mjs`), no real document. These are
provider-rights, scientific and legal determinations, so they require the
owner or an independent reviewer.

Also unresolved: `effectiveUtc`, `validUntilUtc`, `projectionAccessNotAfterUtc`
and `maximumProjectionSeconds` (1..86400) are real owner choices.

G15 therefore stays OPEN for authoring/review of those documents, not for code.
No database write, no provider call, no paid authority.
