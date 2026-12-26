# S257 — G10 real reviewer key wired into protected workflow, audit pass (Dec 26 UTC)

Parent `316ee5ec33e82f6c306d36d4648131ca083eb160`. Continuation of S256.

## What the owner did (chat-recorded, not fabricated here)

1. Confirmed in chat that `CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md`,
   `PROVIDER_BUDGET_APPROVAL_2026-11-22.md`,
   `SCIENTIFIC_RUNTIME_BINDING_REVIEW_2026-11-22.md` and
   `OWNER_RISK_AND_REVIEW_2026-11-22.md` are the final intended G10 review
   basis (recorded as S254).
2. Reviewed the 8-flag approval checklist in
   `scripts/uv022-post-supply-protected-runtime.mjs`'s `approvals` array.
   6 of 8 were already set weeks earlier (Nov 22-24); the owner then set
   the 2 remaining themselves, directly via `gh secret set`, after being
   told exactly what each attests to:
   - `P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED`
   - `P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED`
3. `V39_P5_POST_APPROVED_CODE_SHA` was refreshed to the current exact head
   (`316ee5ec33e82f6c306d36d4648131ca083eb160`) -- this one step was done by
   this session directly, since it is a mechanical pin update, not an
   approval attestation.
4. The owner generated `P6_PRIVATE_POST_REVIEWER_TRUST_BASE64` (public key +
   fingerprint + their own explicit `independentPostReviewerPinsApproved:
   true` attestation) and `P6_PRIVATE_POST_REVIEWER_KEY_BASE64` (their real
   Ed25519 private key, base64) and set both directly via `gh secret set`
   from their own Replit Shell. The private key was never seen, requested,
   or logged by this session -- only its public fingerprint
   (`6d8ced21d7566cba8e3af96e3ab91ac5704dc5e85f90080d6cf33ed44007abb9`) was
   ever referenced.

## What this session verified

Dispatched `phase6-private-transport-two-login-readonly-manual.yml` with
`confirm=UV022_VERIFY_POST_REVIEWER_NO_PROVIDER` (audit mode only, per
`protectedPostSupplyHost`'s own `--audit` branch, which never loads a
database URL and issues zero signatures). Run
[51915435952](https://github.com/HKcode22/ReplitTranvr/actions/runs/51915435952),
job `protected-branch-post-supply`, printed:

```
{"status":"POST_REVIEWER_KEY_MATCH_READ_ONLY_NO_GO","reviewerMatch":true,"exactCodePinMatch":true,"providerCalls":0,"databaseWrites":0,"signaturesIssued":0,"paidGo":false}
```

This confirms, for real, on hosted CI: the owner's actual private key
cryptographically matches the fingerprint in the trust blob, and the
code-SHA pin matches the exact current head. Zero provider calls, zero
database writes, zero signatures issued -- read-only confirmation only.

## What this does NOT establish

- This is still audit mode (`--audit`), not issue mode (`--issue`) or
  publish mode (`--publish`). No real signature has been produced by the
  automated path yet; S256's signature was produced by the owner's manual
  `uv022-owner-post-review-assemble.mjs` run, outside this workflow.
- No actual POST acquisition route or settlement admission has occurred.
  G10 remains OPEN -- this closes the "is the wiring correct" question, not
  the gate itself.
- `P6_PRIVATE_READER_DATABASE_URL` / `P6_PRIVATE_PUBLISHER_DATABASE_URL`
  were not touched; publish mode (which needs those) was not attempted.

No code changed in this step. No production mutation, no paid activity, no
new SQL, no database write.
