# S278 — G11-7 cycle-awareness audit (Dec 26 UTC)
- Searched server/ and scripts/ for Cycle 1 dates/constants. server/ has none. Cycle-specific literals exist only in owner/candidate scripts for Cycle 2 (by design).
- Runtime readers of clean.adb_phase6_authorization / calendar rows (closed-epoch-scope, epoch-retirement-runtime, closed-epoch-retirement) filter by cycle_namespace and manifest_sha256 and hold on mismatch.
- Finding AUTO-1g: authority table CHECK and history pins are two-cycle only (namespace IN (1,2)); a Cycle 3 rollover needs a generalized migration. Does not affect Cycle 2.
- G11-7 closed. Remaining before G11/G17 close: G11-6 and G17-4 (need Cycle 1 end at 2026-12-27T04:00Z), G10-4 final audit.
