# S268 — G15: owner-directed fingerprint readback added (Dec 26 UTC)

Parent `175b710e2c1d0444e23ab64d57bd7e7d08012288`.

## Context

Building the association-policy exclusion list for G15 requires the two
existing SOURCE reviewer public-key fingerprints
(`dayReviewerFingerprintSha256`, `queryReviewerFingerprintSha256`),
already installed in `P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64` from before
UV022. The owner does not have a record of these values outside this
secret. The existing readback job
(`protected-branch-existing-actors-readonly`) deliberately never prints
secret-derived values ("Output only fixed labels and MATCH/HOLD; never
print values"). The owner explicitly directed printing these two
specific fields, overriding that caution for this case: they are SHA-256
fingerprints of already-public Ed25519 public keys, not the private key
or any other trust field, so printing them is not a credential
disclosure.

## Change

`.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml`:
added two `console.log` lines inside the existing inline trust-probe
script in the `protected-branch-existing-actors-readonly` job, printing
only `t.dayReviewerFingerprintSha256` and `t.queryReviewerFingerprintSha256`
after the existing verification succeeds. No other field of the trust
object is printed. No new secret is loaded (the step already has
`P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64` in its env); no new job, no new
permission, no DB write, no provider call.

## Owner-generated PRE-association reviewer key

The owner also generated a real Ed25519 keypair for the PRE side of the
G15 association policy (none existed to reuse, correctly -- this key was
never created earlier in the session, per the standing rule against
generating PRE-attestation signing material on this session's own
initiative). Two keys were generated in sequence; the final one in
`/tmp/uv022-pre-association-signer.pem` has fingerprint
`3395903a08c8a1988b74df8e55df69e1aa899a787381eb0aa826ad3fc2610aa4`.

## Next step

Push, run CI, move the pin, refresh the role plan, redispatch the census
workflow, and read the two new fingerprint lines from its log to get the
real forbidden-fingerprint list.
