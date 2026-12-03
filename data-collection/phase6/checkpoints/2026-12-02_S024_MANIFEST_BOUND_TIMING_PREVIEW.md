# December 2, 2026 — S024 manifest-bound timing preview

## Change

On the existing draft #997 branch, I204/T201 now requires the non-admitting S024 geometry preview to consume canonical timing-policy bytes with an exact SHA-256 and an expected prospective manifest SHA-256. The validator accepts only the approved proposed windows (T-24h 900 seconds, T-6h 900 seconds, T-90m 300 seconds) and the existing 2,000 ms commit margin. It rejects altered windows, malformed or noncanonical bytes, profile hash mismatch, manifest mismatch, and unvalidated mutable profile objects. The preview returns both hashes and continues to state `admissionAuthorized: false`.

This does not verify an external signature, add a real reviewed study manifest, or connect the proposal to V0087/V0092 SQL, Stage14 writing, the database-clock waiter, or runtime admission. Existing 180-second claim windows, 2,000 ms margin, signed cutoffs and installed migrations remain unchanged. S024 stays engineering-open for a new reviewed manifest and coordinated SQL/runtime/admission implementation.

## Verification

- Node 26.8.1 direct module check passed for exact T6 timing, frozen policy values, hash output, non-admitting status and manifest-drift refusal.
- `git diff --check` passed.
- The immediately preceding PR #997 head `bad36efe55bbff67ee45a05dbc95f224902b60f0` had 48/48 hosted pull-request workflows successful. The first run on source commit `3075b437c2216227e44dca54e70108da1d4a90b4` correctly failed the V6 exact-source check because `.replit` still named the prior source pin `fb93d8a68fd799af1c1b0dabffcee1742731c1f2`; the runtime bytes changed after that pin. Config-only successor `a1a61dbd19e83fd8c47c8920028c831d95002ea7` points `.replit` at exact source commit `3075b437c2216227e44dca54e70108da1d4a90b4` and passed all 48/48 hosted pull-request workflows. V6 passed as run `47041323274`; source diagnostics and full offline suite passed as run `47041324146` (including actual disposable PG16 job `144030088297` and fixed-metadata job `144030088582`).
- Local Vitest dependencies are not installed in this worktree; the focused regression is staged for the existing hosted workflow.

## Next step

The next engineering slice is the manifest-bound SQL claim plus waiter/Stage14 integration. It must consume the exact prospective profile, keep the nominal signed cutoff and 2-second margin, and preserve the legacy 180-second path. No new reviewed prospective study manifest or independent signature exists in this checkout, so the code above remains preview-only and cannot serve as an admission artifact. No provider request, production database write, migration installation, paid arm, deployment or scientific closure occurred in this change.
