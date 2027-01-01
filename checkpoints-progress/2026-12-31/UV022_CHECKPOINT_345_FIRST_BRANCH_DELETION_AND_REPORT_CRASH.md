# Checkpoint 345: release 8f0a10fc read back

Written December 31, 9:15 PM Pacific. The relay moved to `8f0a10fc` at 8:51 PM; CI 53090221037 was green.

- Branch deletion ran in production (53090864210): primary nothing due; private removed 6; research
  deletion succeeded (nothing due, 30 live links). The private lane still reports the known false deadline
  until V0133 (F069).
- The hourly watch (53092541221) crashed with SQLSTATE 42501: the report user may not read
  `clean.phase5_http_non200_receipt_v39`. The daily report uses the same query. The unit tests did not show it; Fixed: without the read, empty answers count as owed, as before, and the watch says
  `boardsEmpty: "UNREADABLE"`.
- Correction, 10:15 PM: the practice run (`uv022-later-chain.yml`) did catch it. It failed on `8f0a10fc`
  and `7c713a04`, and I had not read it. It passes the report user the same grants as production, so the
  two-column grant is now in `reportReaderGrants()`.
- The alarm email arrived at 9:39 PM (failed wake, run 53095604208). F071 is shown to work.
- Grant to run (your step, with V0133):
  `GRANT SELECT(source_reservation_sha256,http_status) ON clean.phase5_http_non200_receipt_v39 TO uv022_report_reader;`
