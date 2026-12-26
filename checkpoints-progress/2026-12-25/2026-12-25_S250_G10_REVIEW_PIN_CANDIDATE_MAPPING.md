# S250 — G10 detached POST review: candidate pin mapping found, owner confirmation required before any signing

Continuing from S249 (new POST reviewer keypair installed as public-only trust). This session traced
`routeTrust.pins` (consumed by `detachedBinding`/`inspectDetachedPostReviewForCustody` in
`server/collection/production.mjs`) to its real origin: `routeTrust` is NOT read from a hidden
environment secret — it is supplied by whoever assembles the draft, as a field inside the draft entry
itself (see `scripts/uv022-branch-post-current-run-review.mjs:55` and
`scripts/uv022-post-draft-issuer.mjs:39`, both passing `item.routeTrust`/`reviewed.routeTrust`
directly). So the real missing piece was never a lost secret — it is: which real, already-existing
review documents do these pins correctly reference.

## How this was found

A reflog entry on the owner's own Replit filesystem
(`.git/logs/refs/remotes/origin/phase6/actual-first-seed-post-geometry-review`) led to fetching that
real remote branch, which in turn led to `CURRENT_GOVERNANCE/REFERENCE/SCIENTIFIC_RUNTIME_BINDING_REVIEW_2026-11-22.md`.
That document literally quotes, inline, the digest `0e921e6e945637d8eaae52a7e523de3da6b11b7c21124e6b807de993dd849e13`
as "Bounded rights review" — which is the **exact, independently computed SHA-256** of
`CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md` as it exists in this repo today. This is a
verified match, not a guess.

That same binding-review document also names a real historical commit,
`7c17d960b1188ae5ef48dc0cb3021007d9402016`, which is still reachable in this repo's object store and
contains two real, substantive files:
- `data-collection/phase5b/reviews/2026-11-28_CONDITIONAL_POST_TECHNICAL_SCOPE.json` — a genuine
  owner-delegated technical scope review for the conditional POST endpoint, itself embedding
  `manifestSha256: a596feb9...` and `rightsSha256: 0e921e6e...` matching the live manifest/rights pins.
- `scripts/v39_phase5b_budget_reconcile_owner.mjs` — hardcodes the same manifest/calendar and the same
  frozen per-category unit caps described in `PROVIDER_BUDGET_APPROVAL_2026-11-22.md`.

## Proposed candidate mapping (NOT yet used to sign anything — pending owner confirmation)

| Review field needed | Candidate source | Confidence |
|---|---|---|
| `manifestSha256` | `a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e` (documented "actual commissioned runtime manifest" in `V3.9_CURRENT_EXECUTION.md`) | Confirmed — matches multiple independent documents |
| `reviewedSourceRightsSha256` | SHA-256 of `CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md` = `0e921e6e...849e13` | Confirmed — exact quoted match |
| `detachedGeometryRightsReviewSha256` | SHA-256 of `CURRENT_GOVERNANCE/REFERENCE/SCIENTIFIC_RUNTIME_BINDING_REVIEW_2026-11-22.md` (`227c5aff...dc86a7b`), **or** SHA-256 of the 2026-11-28 technical-scope JSON (`3525fb75...6522e24`) | Strong candidate, not confirmed — two plausible documents, owner must pick |
| `reviewedCategoryBudgetSha256` | SHA-256 of `CURRENT_GOVERNANCE/REFERENCE/PROVIDER_BUDGET_APPROVAL_2026-11-22.md` (`f810be98...c43a69`) | Strong candidate, not confirmed |
| `independentEligibilityReviewSha256` | SHA-256 of `CURRENT_GOVERNANCE/REFERENCE/OWNER_RISK_AND_REVIEW_2026-11-22.md` (`b6bce6d4...4e3a5b`) | Candidate — plausible but weaker; this document is explicitly an owner *decision*, not an eligibility review in name |
| `reviewedProviderPriceSha256` | **No matching document found in this repo.** The binding-review doc cites a "cost" hash (`cef58dcc...`) that does not match any file here — it was computed from an external document never checked in. | Open — needs owner input |
| `route.reviewedProviderContractSha256` | **No matching document found in this repo.** Cited "provider contract" hash (`63b8daf19...`) likewise refers to the actual AeroDataBox contract/ToS text itself, external to this repo. | Open — needs owner input |

## Why this stopped here instead of building the signed draft

Two of the seven required pins (price, provider contract) reference material that is genuinely not in
this repository and was last reviewed over a month ago (Nov 22). Signing a route today on a month-old,
unverifiable price/contract snapshot would be the kind of silent substitution this entire review
mechanism exists to prevent. This is now squarely an owner decision: either locate the original
external cost/contract documents (if kept anywhere), or treat this as the moment to do a fresh,
current AeroDataBox pricing/ToS check, consistent with "exact main changes require a deliberate
release review, not auto-pinning" already written into this governance.

No secret was read, no key was used, no pin was written to any file or draft. This is a proposal only.

## Verification

No code changed this session; no CI run required. Pure investigation/archaeology plus independent
SHA-256 recomputation of real, version-controlled files, cross-checked against digests quoted inline
in existing governance documents.
