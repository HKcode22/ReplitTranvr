# S292 (2026-12-27): Cycle 2 production values and Packet B review

## Done in production (no provider calls, no database writes by these steps)
- Release `b70c9083b`: five CI jobs green, pins moved, actors verified (9 scopes, 1 session).
- Cycle 2 package built from the staged rows and stored as `phase6-protected-runtime` environment
  secrets. Repository-level Cycle 1 values are unchanged; deleting the environment secrets reverses it.
- Role plan regenerated: only `sourceLimits.manifestSha256` changed. Without this every collection
  job would have refused Cycle 2.
- Variable `P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256` set to the Cycle 2 manifest, so published day
  packets expire on time. Previous value: `a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e`.
- Publication job run once: all three restricted logins connected, 31 days later, nothing written.

## Code
- The package job now also re-issues the Packet B pre-storage review for the cycle. Only the manifest
  and rights digests change. The field rules stay in their secret; only digests are written out. The
  job refuses if research retention ends before the cycle does.
- The PRE and PRE-attestation jobs read `P6_PHASE7_PRE_CYCLE_REVIEW_BASE64` when it is set.

Nothing was removed.

## Not verified
No PRE fragment has been written for Cycle 2. The first can only happen after the first source
response.
