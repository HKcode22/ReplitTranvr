# Checkpoint 310: real-flight rehearsal with all six inputs, and the midnight fix

2026-12-28.

## Real flights (run 52329697480, code `ae1fb44a4`, 4 units, throwaway database)
| Step | Result |
|---|---|
| Board response (WSSS) | 446 rows: 329 codeshare listings, 109 operating flights, 8 ambiguous |
| Records prepared | 66. The other 43 had cutoffs more than three hours after the one request; in a cycle a board is asked every 15 minutes |
| Followed to cutoff | 7 due in the quarter hour followed, 7 kept before cutoff |
| Inputs on the 7 records | arrival time, airport busyness, departure shift, reported status, visibility, wind: 7 of 7 each |
| Source values inside records | none of 431 checked |
| Attested before cutoff | 2 of 2 |
| Outcome request | sent and stored (2 units); no label, the flights had not left |
| Phase 7B export and coverage | read the 7 records; 109 seen, 66 enrolled, 7 kept |
| After deleting the source rows | records unchanged |

This is real provider and weather data through the real code, on a disposable database with
test signing keys. It is not the production schedule, database or keys.

## Fixed today
An outcome request due near UTC midnight was pushed to 00:15. Flights in that batch that left
before 22:15 were then asked about more than two hours late and could never be labelled.
Found by the practice run. Cycle 2's board windows sit on four-hour marks: 0 flight-minutes
affected across its 31 days. Batches are now cut before midnight only when needed.

## Practice on the released code (run 52329321095)
6 h, 90 min, labelled bundle with and without a dying worker, 32 and 96 flights on one cutoff:
six of six passed.

## Still open
No production request, record or label yet (first request about 2027-01-01 17:45 UTC).
No 24-hour records. No airport or carrier in kept records.
