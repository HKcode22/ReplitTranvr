# Checkpoint 348: rename done, V0133 applied, FAA status was being dropped

Written January 1, 2027, about 1:35 AM Pacific.

- Production runs from `phase6b/data-collection` since 1:07 AM (code `101c4dd0`). The old branch is kept.
- Owner applied V0133 and the report-reader column grant. The hourly check now reads `boardsEmpty` as a
  number (run 53118986801), and deletion passes.
- Failures since 10:40 PM: only jobs that straddled a release and refused the old code pin.
- Yield run 53119199900, 30 records: no weather (all cut before weather saving began at 9:01 PM); no FAA
  status; 2 overdue requests (Dec 31, permanent, item 176).
- **Fixed:** FAA status was accepted only within a minute of the flight list's arrival, which is long
  before the record is made. It is now judged against the record's cutoff (read at or before it, at most
  15 minutes old). The 30 records cannot be repaired. Whether FAA applied to them at all depends on their
  airports being US ones, which this report does not show.
- **Open (method):** origin weather is still chosen as of the list's arrival, not the cutoff, so it can be
  hours older than it needs to be. Changing it changes what the signed record carries, so it is not
  changed here.
- **To verify after the first records (about 10 AM):** weather, destination weather and FAA counts above 0.
