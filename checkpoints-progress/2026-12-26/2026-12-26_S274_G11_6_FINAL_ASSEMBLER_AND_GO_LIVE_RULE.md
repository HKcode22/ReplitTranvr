# S274 — G11-6 final assembler; owner go-live rule (Dec 26 UTC)

- Owner read-back: `clean.adb_phase6_authorization` has no "active until" column (columns include enabled,
  revoked_at_utc, manifest_sha256, calendar_hash). So the predecessor-tail input is Cycle 1's own calendar end
  (`cycle1LastServiceEndUtc`), compared with a real clock reading; the table is not the source.
- Owner free quota read 2026-12-26T12:41:04Z: 57,995 of 60,000 units, reset 2027-01-04T02:21:21Z (>= 41,954 needed).
  Must be re-read after Cycle 1 ends.
- `scripts/uv022-owner-cycle2-final-assemble.mjs`: step 1 prints flags and the two digests to sign last; step 2 verifies
  the signer output. Dry run reproduces manifestSha256 `271b98b9...` (matches the earlier signed digest) with
  tail=false; once tail=true the manifest digest legitimately changes, so tonight's signature is a fresh one.
  Round-trip with a throwaway key verified calendarSigned=true; key deleted.
- Owner rule recorded in plan section 13: nothing is enabled or deployed until the science works; D-1..D-5 are
  go-live blockers, not optional.
