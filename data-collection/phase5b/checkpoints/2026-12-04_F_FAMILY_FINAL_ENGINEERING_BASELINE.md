# December 4 — F-family final engineering integration branch

Owner #1016 adopted exact main 7c866e10a8cd2ffebc8c0f6604b622a90e77afb7, relay 1cd8e68c32c2f7ab9c470d4e9ee0c6027d6768b3; retention 47438560890 both jobs succeeded; final paused pins/readback PASS. #1016 included #1015 real T215 16/16 and heartbeat 76/76. Scoped engineering/deployment completed; no paid or prospective acceptance inferred.

## Owner direction
Finish remaining F-family coding, integration, build and tests on one consistent branch before another merge or production cutover. Keep genuine paid scientific acceptance and operational recurrence separate from engineering acceptance; no new paid requests, providers, credentials, or replay. Preserve F046 CLOSED and historical no-backfill classifications.

## First integrated correction
One final F-family integration branch only. F007/F048: shared custody write transaction handles lost BEGIN/ROLLBACK and unknown COMMIT, quarantines uncertain client, no new replay or authority. Existing restricted PG16 suite tests real ACK fault boundaries in single and batch paths. F005/F010/F026/F027/F042: existing SOURCE-to-PRE resolver regression now invokes actual independently signed standalone publication handoff and unresolved-optional-peer base PRE preservation. SQL inputs in this resolver test remain fixtures. CODE_COMPLETE_TEST_PENDING; no production deployment or full upstream PG16 chain claim.

The existing single/batch write functions previously swallowed rollback errors and set the transaction-open flag only after BEGIN acknowledgement. A real BEGIN with a lost response could leave an active session. Both now use one acknowledged cleanup path; unknown COMMIT requires independently reading original custody, never a write retry. No new SQL or successful-path round trip.

The existing upstream resolver test now checks the exact proof-attached packet through both independently signed issuance calls, with absent and unresolved optional T24 metadata. It does not replace the missing real upstream SOURCE-to-Stage14 integration regression. #1016 downstream real PG16 settlement and PRE writer tests remain independently valid.

## Status
24 fully CLOSED / 36 NOT_CLOSED unchanged. Remaining P0/P1 and operational engineering is not certified complete by these scoped changes. Further code/test work stays on this branch; no production merge or owner shell step requested.
