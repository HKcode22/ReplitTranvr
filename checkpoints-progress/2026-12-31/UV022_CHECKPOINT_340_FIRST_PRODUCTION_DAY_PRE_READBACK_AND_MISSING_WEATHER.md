# Checkpoint 340 — First production day: one PRE readback failure and missing weather (Dec 31, 2026 evening Pacific)

Evidence is from GitHub Actions logs of the production workflow on release 135. **I have no direct database
connection to production.** Every count here is a count a production job printed. GitHub masks any printed value
that equals one of the secret values `0` or `1`, so some numbers in the raw logs show as `***`; only numbers that are not masked
are quoted, and anything I had to infer is marked *inferred*.

## 1. Production counts (from `UV022_CYCLE_COUNTS`, Cycle 2, all four airports, 24-hour horizon so far)
| Time (Pacific, Dec 31) | requested | stored | enrolled | preserved (task state VERIFIED_ON_TIME) | missed | quarantined |
|---|---|---|---|---|---|---|
| 4:01 PM | 8 | 8 | 25 | 0 | 0 | 0 |
| 4:16 PM | 12 | 12 | 25 | 1 | 0 | 0 |
| 4:31 PM | 16 | 16 | 25 | 3 | 0 | 0 |
| 4:46 PM | 20 | 20 | 25 | 6 | 0 | 0 |
| 5:16 PM | 28 | 28 | 25 | 11 | 0 | 0 |
Planned for the cycle: 384. Labels: 0 (none due yet: no 6-hour record exists yet). Every request reserved units and every one stored its answer (20 of 20, then 28 of 28).
The remaining enrolled flights are not losses: each waits for its own cutoff. "Enrolled 25" stayed flat while requests grew from 8 to 28. I have not explained that yet; enrolment runs in its own job from stored boards, so the first thing to check is whether the later boards are enrolled at the next wake. **Not yet confirmed**: that every enrolled flight ends preserved. The yield report raises an alarm (`lost`, `partial`) when one does not; both lists were empty at 5:16 PM.

## 2. The PRE failure (run 53063528715, job `protected-branch-current-later-pre`, 4:39 to 4:51 PM)
What the log shows (tick 1, 4:40 PM): `PRE_TICK_PARTIAL_RECONCILIATION_REQUIRED`, selected 4, processed 3, **verified 2**, claimed 3,
24-hour witnesses verified 2, queue acknowledged 2, outcomes `PRE_FRAGMENT_VERIFIED` 2 and `PRE_READBACK_UNVERIFIED_NO_REPLAY` for the
third record. The job ended with exit code 2 because that first tick was not complete, although later ticks were.

What that status means in the code (`server/collection/pre.mjs`, `worker.mjs`): the write **was acknowledged as committed** (the
packet id is known); the separate read-only login then could not confirm the stored packet. By design the write is
never repeated. The packet id is remembered and the next ticks only **read** it again (`reconcileReviewedPreOnce`).

What happened next (same job): ticks at 4:40:48 to 4:41:36 found no due work; at **4:42:36 a tick completed with one verified fragment**
(*inferred*: the reconciliation of the pending record, because no tick afterwards reported `PRE_DEFERRED_RECONCILIATION`, which it would
while any exact readback was still pending); at 4:48:02 a tick verified two more. The next production PRE job (run 53067015242, 5:09 PM)
had only `PRE_FRAGMENT_VERIFIED` outcomes, no unverified one, and ended with success.

Conclusion, with limits:
- **No evidence of a lost or duplicated record.** The PRE job holds no provider key (its admission step refuses a run that has one), so it cannot make a paid request. No write was repeated either: the worker only reads a pending packet.
- **Not proven by me**: the exact final state of that one record in the database. I cannot read the database. The cycle report counts 6 preserved at 4:46 PM while the feature census read 7 records, and 11 against 12 at 5:16 PM; the census counts stored packets whose source link is still alive (any cycle) and the cycle report counts tasks in state VERIFIED_ON_TIME. A constant difference of one is consistent with one packet whose task was not yet marked verified. It is also consistent with another cause. **Owner check (read only), query 02 and 03 in `UV022_OWNER_DATA_CHECK.sql`**: if the VERIFIED_ON_TIME total in 02 is one less than the kept-record total in 03, send me the two numbers and the state of the odd record; I will reconcile it without any write.
- Root cause of the failed first readback: **unknown**. The code swallows the error text on purpose (no error text in public logs). The four possible causes were not distinguishable. That is a diagnostic gap, and the fix below closes it.

### Fix (release 136, code only, no signed value changes)
`pre.mjs` now returns a fixed reason code with an unverified readback: `READ_FAILED` (the read login threw), `READ_NOT_VERIFIED_COMMIT` (the read
returned something that is not a verified commit), `PACKET_DIFFERS` (stored packet not equal to what was signed), `PACKET_UNREADABLE` (packet not readable safely).
The worker adds one counter `PRE_REASON_<code>` to the tick outcomes. No error text is ever logged. Four existing tests were updated for the new
field and one new test checks the codes. Next time this happens the log shows which case it was.

## 3. Weather: zero airports, a real defect (root cause found)
Weather jobs at 3:49 PM and 4:39 PM printed `{"status":"WEATHER_COLLECTED","airports":0,"batches":0,"failed":0}` then `NO_WEATHER_TO_PUBLISH`.
Cause: `scripts/uv022-weather.mjs` picks airports of board windows that start within **9 hours**. The first service window starts Jan 1 4:00 PM Pacific;
the first 24-hour records are written Dec 31 from 3:45 PM, about **24 hours** earlier. At those times no window was within 9 hours, so no airport was chosen,
and the job reported success. The 6-hour and 90-minute horizons are inside 9 hours and are **not affected**. Effect seen in production: `wind_bin` and `visibility_bin` held
0 of 7 and 0 of 12 records, and the NOAA METAR and TAF extra inputs held 0 of 3 and 0 of 8.
That is a missing producer for the 24-hour horizon, not an expected quiet period.

What is lost and what is not:
- Records already written are unchanged; the six-input record is signed and cannot gain weather afterwards. The records are still valid (missing weather never blocks a record).
- The weather itself is not secret and not purchased: NOAA observations and forecasts of that hour exist in public archives. Adding weather to the
  stored extra inputs of these records afterwards from an archive is possible in principle, but it needs a reviewed archive source and an as-of rule (the value must be the
  report that existed at the cutoff). **Not built; owner decision and new item**, recorded below.

Fix (release 136): `WEATHER_LOOKAHEAD_HOURS` 27 (more than the 24-hour cutoff). A test pins that the look-ahead exceeds 24 hours. Weather is fetched from NOAA for free;
the change adds NOAA requests only for the four airports of the day. The fix takes effect for 24-hour records written after the release.
Release timing: the release gap check says a release is safe from 04:45 UTC Jan 1 (8:45 PM Pacific Dec 31); the 24-hour records for later windows are still being written
after that, and this fix helps them.

## 4. What remains unknown after this checkpoint
- Final state of the one record whose first readback failed (database needed; owner queries 02 and 03).
- Whether the 6-hour (first purchase Jan 1 9:45 AM Pacific) and 90-minute (2:15 PM) horizons get weather and all inputs in production (first evidence Jan 1 afternoon).
- Whether history inputs fill (query 05 after day 2).
- Extra inputs: 8 of 12 records at 5:16 PM; the writer runs once after each PRE job, so it lags by one wake. If it stays behind after two more wakes, that is a fault.
