# S261 — G11 first real owner-signed seed witness, bridged (Dec 26 UTC)

Parent `fa21b8be36279785b528552227b33ce39ed88d4b`. Continuation of S260's
seed-witness verifier.

## What the owner did

Generated a real Ed25519 keypair in their own Replit Shell
(`openssl genpkey -algorithm Ed25519`), fingerprint
`822dbc1967ffebd7ab7392426e89bc657fcb303fa6b762f727ef9824d0042a7c` --
distinct from the G10 reviewer key's fingerprint
(`6d8ced21d7566cba8e3af96e3ab91ac5704dc5e85f90080d6cf33ed44007abb9`), which
was passed as the excluded signer, enforcing that the two acts (POST review
and seed witness) were not performed by the same key. Ran
`scripts/uv022-owner-seed-witness-assemble.mjs` against the real,
already-committed Cycle 2 seed (`crossoverSeed`
`82aed17c3ff1382ec2f89668d8745fada1347bde8ddca69e1e0ed8a17c1e0540`), real
geometry digest, and real frame digest. Private key never left the owner's
shell or reached this session; only the resulting public key, signature
and fingerprint were ever seen here.

## What this session verified

The real signed attestation was fed into
`buildActualCycleTwoReviewCandidate(root, witnessAttestation)`. Receipt:

```json
{"status":"ACTUAL_CYCLE2_UNSIGNED_NATIVE_REVIEW_CANDIDATE_NO_GO","parentDays":31,"templates":6144,"independentSeedWitnessVerified":true,"witnessFingerprintSha256":"822dbc1967ffebd7ab7392426e89bc657fcb303fa6b762f727ef9824d0042a7c","paidGo":false,"providerCalls":0,"databaseWrites":0}
```

`independentSeedWitnessVerified` is now genuinely `true` for the first
time, against a real signature -- not a hard-coded value and not a test
fixture. Full package digest:
`ad72d79abf1672cec4de179f7030015b63d11edda17e218011b01090417974e1`.
See `S261_G11_FIRST_OWNER_SIGNED_SEED_WITNESS.json` in this same folder
for the exact wire bytes and receipt (no private key material present).

## What this does and does not establish

Establishes: the seed-witness mechanism works end-to-end with real owner
key material, cryptographically proving the signing key differs from the
G10 reviewer key.

Does not establish: real third-party independence (the owner signed both
the G10 review and this witness attestation -- a deliberate, explicitly
surfaced tradeoff per S260, not something this code can decide);
`predecessorAuthorityTailVerified`, `providerRightsVerified`,
`currentQuotaVerified`, and `calendarSigned` remain `false` -- each needs
a separate real action, not a script. G11 stays OPEN.

No code changed in this step. No database write, no provider call, no
paid authority, no production mutation.
