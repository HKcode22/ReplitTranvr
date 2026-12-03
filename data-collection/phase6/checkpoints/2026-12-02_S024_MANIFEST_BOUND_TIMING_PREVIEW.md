# December 2, 2026 — S024 manifest-bound timing preview

## Change

On the existing draft #997 branch, I204/T201 now requires the non-admitting S024 geometry preview to consume canonical timing-policy bytes with an exact SHA-256 and an expected prospective manifest SHA-256. The validator accepts only the approved proposed windows (T-24h 900 seconds, T-6h 900 seconds, T-90m 300 seconds) and the existing 2,000 ms commit margin. It rejects altered windows, malformed or noncanonical bytes, profile hash mismatch, manifest mismatch, and unvalidated mutable profile objects. The preview returns both hashes and continues to state `admissionAuthorized: false`.

This does not verify an external signature, add a real reviewed study manifest, or connect the proposal to V0087/V0092 SQL, Stage14 writing, the database-clock waiter, or runtime admission. Existing 180-second claim windows, 2,000 ms margin, signed cutoffs and installed migrations remain unchanged. S024 stays engineering-open for a new reviewed manifest and coordinated SQL/runtime/admission implementation.

## Verification

- Node 26.8.1 direct module check passed for exact T6 timing, frozen policy values, hash output, non-admitting status and manifest-drift refusal.
- `git diff --check` passed.
- The immediately preceding PR #997 head `bad36efe55bbff67ee45a05dbc95f224902b60f0` had 48/48 hosted pull-request workflows successful. The new source changes have not yet received their own hosted checks.
- Local Vitest dependencies are not installed in this worktree; the focused regression is staged for the existing hosted workflow.

## Next step

Run the existing exact-head CI on the updated #997 branch. After that, continue only with manifest-bound SQL/waiter/Stage14 admission work under the same prospective-only boundary. No provider request, production database write, migration installation, paid arm, deployment or scientific closure occurred in this change.
