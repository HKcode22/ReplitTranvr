# S024 staged SQL timing profile preview — December 2

## Scope

This is an additional S024 engineering slice on draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997). It does not change V0087/V0092 claim windows, V0088 Stage14 admission, the signed historical study, or any existing queue row.

The staged V0123 migration creates an immutable prospective timing-profile table keyed by the exact manifest hash and storing the protocol and profile hashes. It accepts only the current prospective proposal: 900 seconds for T−24h, 900 seconds for T−6h, 300 seconds for T−90m, and a 2-second commit margin. The migration inserts no profile row and grants the PRE writer no table or preview-function access.

Its SQL preview function checks all three hashes, computes the nominal horizon cutoff and proposed open/margin boundaries, reports observed lead, and always returns `admission_authorized=false`. A profile digest is an identity check, not a signature or independent review.

## Verification

- The SQL regression passed on an isolated local PostgreSQL 14 instance using minimal V0087/V0092 interface stubs. It covered T6, T24 and T90 geometry, the exact 2-second boundary, profile hash mismatch, immutable rows and denied PRE-writer privileges.
- This local check is not a PostgreSQL 16 run and does not test the real V0087 queue. The existing V0092 disposable PostgreSQL 16 workflow now installs the staged migration and runs the regression; that hosted result is pending.
- TypeScript `npm run check` and `git diff --check` are being checked for this change.

## Remaining S024 boundary

S024 remains `ENG_OPEN`. No actual reviewed prospective manifest or signed profile exists here. The SQL preview is not connected to claim selection, the Stage14 writer, or the database-clock waiter. A later reviewed successor must bind the profile through all those paths while preserving cutoff, source availability and commit-margin checks. No production migration, timing change, provider request, or paid action was made.
