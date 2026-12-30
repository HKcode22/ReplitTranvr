# Checkpoint 323: draw receipts, 24-hour findings, two checks

2026-12-30 UTC.

**Done**

- Day 1 drawn 07:08 (run 52700445354) and published 07:11 (run 52700800400, 192 queries). Checklist 2, 3,
  141 and 143 closed. Before launch: nothing open. An earlier report said the draw was still due; it was not.
- Hourly watch: one unsure record write now raises an alert.
- Scoring: declines a record missing a whole source; every score is research-only.

**24-hour records: not built. What the code needs (checklist 14, 15, 16, 93)**

1. The 24-hour requests are paused, so no 24-hour data arrives.
2. Cycle 2's signed daily policy has no 24-hour review fields. Adding them changes the digest the package
   and preservation review are bound to, after Day 1 was published under it.
3. Every 6-hour record declares no 24-hour observation. That wording, the database read (V0131) and the
   outcome match must change together. Applying the database change alone would let a false record be signed.
4. A job that publishes and signs the 24-hour packets (`t24-producer.mjs` builds bytes only).
5. A test on a database with all three horizons, one failing.

The first 24-hour request for a Jan 2 flight would leave Dec 31 16:00 Pacific. Choice for the owner: keep
Jan 2 with 6-hour and 90-minute records and build 24-hour for Cycle 3's package, or move Cycle 2 (a new
calendar signature).
