# S277 — AUTO-1a/b: beacon seed and standing authorization policy (Dec 26 UTC)

- `server/collection/cycle-seed-beacon.mjs`: drand default-chain round selection after the freeze, two-relay
  agreement (identical round/signature/randomness, randomness = sha256(signature)), deterministic seed bound to
  geometry, frame, chain and round. Checked against real values from both relays (round 1000). 4 tests.
- `server/collection/standing-authorization.mjs`: Ed25519-signed one-time standing authorization (exact key set,
  <=365 days, <=3 cycles, unit cap <=50,000, quota floor, generator digest, rights digest, stop-rules digest) and a
  pure `evaluateSuccessorAdmission` returning named refusal reasons; ADMIT never implies a paid GO. 4 tests.
- `scripts/uv022-owner-standing-authorization-sign.mjs` and `scripts/uv022-standing-generator-digest.mjs`: the owner
  signs once; the body is built from repository files (no pasted values).
- Limits stated honestly: no BLS verification of the beacon (agreement across two independent relays plus the
  sha256 relation is the integrity check); rights validity end is the owner's signed value, not read from the provider.
- Remaining: AUTO-1c..f (plan section 16). No behavior change to Cycle 2 or any live path.
