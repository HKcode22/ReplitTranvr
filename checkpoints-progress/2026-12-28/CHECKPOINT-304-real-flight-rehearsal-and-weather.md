# Checkpoint 304: real-flight rehearsal and weather

## Real flights, throwaway database (run 52249415780, 4 units)

- 297 flights in the response: 207 codeshare duplicates, 90 operating flights.
- 52 became records; 38 were skipped as older than the 3-hour limit because the rehearsal asks once.
  The day plan asks for each window every 15 minutes.
- 52 of 52 proofs stored, 52 enrolled. 4 of 4 flights followed to their cutoff were kept on time.
- One record attested before its cutoff. One outcome request reserved, sent and captured.
- 288 source values checked: none in the kept records.
- Not covered: matching, label and bundle; production logins and archive; the relay wake.

Stored in the throwaway database only, which ended with the run. Nothing was added to production.

The first run (52249071712) stopped because the test asked for 16 records per pass; the limit is 2.

## Weather

- NOAA METAR and TAF capture, storage and a reader are written and tested, **not wired**. Content-use
  note: `config/phase6b/reviews/weather-content-use.md`.
- A record only takes a value named by its signed proof, so the proof step must read the saved
  report first. With the reader alone, weather reached 0 of 2 records (run 52260333564).
- Destination forecast is not collected.
- A practice run showed the record job's reader login cannot read the planned requests. The airport
  list now uses the login the outcome job already uses, read only.
- That practice run also hung until the 45-minute limit; a refusal now ends it.

## Open

- 24-hour requests (2,048, 4,096 units) cannot become records until item 14 is done. First one:
  Dec 31 23:45 UTC.
