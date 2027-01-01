# Checkpoint 345: release 8f0a10fc read back

Written December 31, 9:15 PM Pacific. The relay moved to `8f0a10fc` at 8:51 PM; CI 53090221037 was green.

- Branch deletion ran in production (53090864210): primary nothing due; private removed 6; research
  deletion succeeded (nothing due, 30 live links). The private lane still reports the known false deadline
  until V0133 (F069).
- The hourly watch (53092541221) crashed with SQLSTATE 42501: the report user may not read
  `clean.phase5_http_non200_receipt_v39`. The daily report uses the same query. Tests granted that read, so
  they did not show it. Fixed: without the read, empty answers count as owed, as before, and the watch says
  `boardsEmpty: "UNREADABLE"`.
- Grant, to run with V0133 (your step):
  `GRANT SELECT ON clean.phase5_http_non200_receipt_v39 TO` the login the reports use.
