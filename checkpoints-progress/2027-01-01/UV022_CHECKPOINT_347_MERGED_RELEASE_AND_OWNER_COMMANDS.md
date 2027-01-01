# Checkpoint 347: merged release e50c9b2f, main off, your two commands

Written January 1, 2027, 1:05 AM Pacific.

- Released `e50c9b2f`: nine commits from another tool (alarm census, counts, weather coverage) with two fixes
  of mine: destination weather is judged against the cutoff, and a run arriving between pages no longer
  breaks the alarm check. CI 53113914386 green; practice run 53109413414 passed.
- macOS cleared `/private/tmp` at midnight. The release copy is now `~/.uv022-release` (no spaces in the path:
  the scripts use `URL.pathname`).
- Main: no run of ours from 11:18 PM. Relay pulls 59 and 60.
- `P6_PRIVATE_EPOCH_DEADLINE_PROFILE=V0133_DERIVED_PROOF_METADATA`; deletion run 53116313093 complete, no holds.

## Your commands (Replit Shell)

```bash
git fetch origin && git show origin/phase6b/uv022-clean-restart:migrations/staged/V0133__phase6_private_derived_proof_metadata_class_v39.sql | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
```

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "GRANT SELECT(source_reservation_sha256,http_status) ON clean.phase5_http_non200_receipt_v39 TO uv022_report_reader;"
```
