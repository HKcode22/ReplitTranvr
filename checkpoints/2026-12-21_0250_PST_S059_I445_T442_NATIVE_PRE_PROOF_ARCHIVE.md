# Travnr UV022 Phase 6B — S059 / I445 / T442: authentic out-of-band PRE_PROOF acquisition

**Workstream:** native independently admitted T−6/T−90 PRE; original Packet B field proof; Replit PostgreSQL restricted immutable read. **Date:** December 21, 2026 Pacific. **Branch:** `phase6b/uv022-clean-restart` ONLY. **Stage A engineering only:** not a live actor receipt or science claim.

## Real defect and code change
S058 introduced one branch-owned protected native PRE wake using the already existing `createProductionLaterPreLanes(...,["PRE"])`. It authenticated the Phase7 PRE proof reviewer and Packet B policy, but **never wired `fieldProofArchive`**. Consequently, a lawfully independent, later-issued signed PRE proof stored in the existing V0106 `PRE_PROOF` immutable archive would not be discovered. Only inline proofs could pass, falsely losing otherwise eligible independent T−6/T−90 PRE despite real retained proof. Missing proof must not be manufactured or guessed.

**I445** changes the existing `scripts/uv022-branch-pre-runtime.mjs` and existing registered branch workflow to reuse **only existing public signer identity secrets**, none of the review private keys:
- `P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64` and its exact Ed25519 SPKI fingerprint SHA, independently distinct from the PRE proof reviewer.
- `P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64` and its existing exact SPKI fingerprint, already pinned in S058.
- Existing signed daily calendar `nativeLaterReview.laterReviewerFingerprintSha256`, from the original immutable 31-day policy.
- Already scoped `P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256`, the original calendar's day/query signer fingerprints, and the existing dedicated private reader role.
- Six distinct public signer identities are enforced; no fake signer, source re-signing or authorization can be created by this branch.

The new `reviewedNativePreProofArchive` returns the original `{authorityPublicKeyPem,authorityFingerprintSha256,forbiddenSignerFingerprints}` contract for `createProductionLaterPreLanes`. The native existing `createProductionPreProofBatchReader` then reads only the exact PRE permit-derived V0106 logical path and authenticates actual immutable content bytes, Ed25519 signatures, signed review expiry, PostgreSQL role, DB clock and packet policy before any PRE claim. The original inline proof remains independently valid; a missing optional archive authority or incomplete optional later/POST signer peer identity cannot globally veto independently verifiable inline T−6. Missing archived bytes remain member-local unobserved, never evidence of a valid proof or license to replay.

**T442** adds generated public-key positive/negative tests: pinned Ed25519, distinct 6 signer identities, exact public archive config, wrong/replaced signer key/pin, duplicate or missing authorities, zero private signing key in native worker, and actual native PRE-to-V0106 reader wiring. T437 full-main compatibility false fixture assumption repaired separately after inspecting [failed CI #50778396480](https://github.com/HKcode22/ReplitTranvr/actions/runs/50778396480) (3/4 jobs green; complete-main failed solely branch-workflow absence in its intentional original-main overlay). A new exact-head four-job CI will verify both repairs.

## Release boundaries
- **Stage A:** actual source code, protected workflow and 4 offline CI jobs. Still needs exact-head verification of new work.
- **Stage B:** commission existing reviewed restricted Replit PostgreSQL roles, current signed calendar and PRE provenance, STOP, original bounds and branch-to-relay operation. No paid collection activated by these engineering edits.
- **Stage C (after collection):** actual 16 field coverage, physical gate-out target, POST evidence, valid retained Packet B and Phase7 eligible yield; no prelaunch demand for unknown observations.

Only `phase6b/uv022-clean-restart` changed. No `main` or `pilot` mutation, no independent signing key imported, no new provider/database/scheduler/role/grant/approval, no paid HTTP or production SQL write, no uncertain original replay.
