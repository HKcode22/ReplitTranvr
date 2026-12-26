# S256 — first real owner-signed G10 POST review (Dec 26 UTC)

Parent `89d965846237cd464f5eee3874d7c7060c129504`. The owner ran
`scripts/uv022-owner-post-review-assemble.mjs` in their own Replit Shell with
a freshly generated Ed25519 keypair (private key never left their machine)
and the S254-confirmed real document basis, producing a genuinely signed
detached POST review: `DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO`,
self-verified against the real `production.mjs` validator.

**Route used:** OMAA (Abu Dhabi International), already present and
confirmed dual-eligible in the owner's S255 fresh frame readback
(`checkpoints-progress/2026-12-26/...` C2 geometry, not invented here) — the
first review simply reuses that already-vetted airport/timezone rather than
inventing a new one. Source/dispatch windows are near-future (Dec 27, UTC)
placeholder test windows, not a real operational commitment.

**Reviewer fingerprint:** `6d8ced21d7566cba8e3af96e3ab91ac5704dc5e85f90080d6cf33ed44007abb9`
(public key only; recorded here for audit, matches no prior signer).

This checkpoint's JSON
(`checkpoints-progress/2026-12-26/S256_OWNER_SIGNED_POST_REVIEW_OMAA.json`)
was then run through `scripts/uv022-post-review-draft-preview.mjs`, using the
real production publisher role login the owner read directly from their
database (`phase6_private_publisher_login_prod20261115`, via one read-only
`SELECT rolname FROM pg_roles WHERE ...` query, no writes). Result:
`POST_DRAFT_PREVIEW_NOT_APPROVED_NO_GO`, `draftSha256`
`c8a571d1591dae2c0cef91f65952ad45fd3c34b93432577c35a011d72261f922`, 1 entry,
zero provider calls, zero database writes, not commissioned.

**What this establishes:** the full mechanical chain from a real owner
signature to a draft preview digest now works end to end with real inputs,
not synthetic fixtures. **What this does not establish:** this one preview
digest is not independently reviewed or installed, the route window is a
placeholder test window (not a real dispatch commitment), and the
`githubRunId` used (`99999999999`) is a placeholder, not a real CI run
number — a production-intended review would use the real run id of the CI
run that produced it. G10 stays OPEN; no paid, production or scientific
result. No code changed by this checkpoint, only real signed data produced
by the owner and bridged through existing, already-tested code.
