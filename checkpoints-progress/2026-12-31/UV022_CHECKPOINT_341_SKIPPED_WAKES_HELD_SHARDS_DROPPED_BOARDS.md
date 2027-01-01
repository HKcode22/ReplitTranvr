# UV022 checkpoint 341: skipped wakes, held shards, dropped boards, lenient alarms

Written Dec 31, 2026, 7:00 PM Pacific (Jan 1 03:00 UTC). Follows checkpoint 340.

## What was failing

| Failure | Runs | What it cost | Cause | State at this time |
|---|---|---|---|---|
| F063 relay skipped wakes | every second relay wake from 4:58 PM | writing windows unattended; 14 of 24 due records kept at 6:18 PM | confirmed | fixed and merged 6:55 PM |
| F066 held roster shards | 53072627351, 53072627829, 53077100857, 53077101058 | those ticks did no roster work | unknown | reason codes in release 137 |
| F067 two boards not bought | 53077133222 | possibly two 24-hour boards | one read, no second try | retry in release 137 |
| F068 monitoring said clear | watch reports | losses not reported | confirmed | fixed in release 137 |
| F069 private packets past deadline | 53070443564, 53072610029 (main) | late deletion of private packets; no provider original was due | sweep deletes only what is due | open, item 166 |

Enrollment did move: the 6:38 PM run registered new flights (19 in one tick, read from a partly masked line).
At 6:38 PM the cycle report showed 34 requests, 34 stored answers, 25 enrolled, 15 kept, none missed or
quarantined. Those counts were read before that run's enrollment finished.

## F063 in detail

The relay starts one dispatcher run in ReplitTranvr. The dispatcher starts the workers as runs of the same
workflow. Before each wake the relay asked whether that workflow had any active run, so a 12-minute worker
session deferred the next wake. A record is written in the last 3 minutes before its cutoff.

The relay now counts only runs whose dispatcher job is unfinished. Each worker lane already has its own GitHub
concurrency group, so a second worker of a lane waits behind the first and starts when it ends. An unreadable
or oversized list still defers. Relay tests: 236 of 236. Merged as TravnrClockRelay pull 58; relay pin moved to
`d23b2e3fde82999e01fe13732e079505e5744d3d` at 02:55:16 UTC.

That the skipped wakes caused the missed records is an inference from timing and the kept share. It is confirmed
only when a later day keeps more.

## Release 137 (written and tested, not released)

- Held shards: the worker reports `SHARD_<code>` with the fixed codes of the signed reader. One possible cause,
  not confirmed: a signed index still lists a shard whose private registry has already been deleted.
- Before purchase: the read-only check is tried three times, 3 seconds apart, and the group report carries
  `memberReasons`. The write and the paid request are still never repeated.
- Alarms: an unreadable feature count is reported; the kept and attested floor is 0.8 (was 0.5). The floor is
  in `config/phase6b/yield-alarm.json`. Expect more alarm emails until the kept share improves.

## Not done

- No production database read was possible here. Record states, the two boards and the held shards are not
  confirmed.
- Items 162 to 172 are open.

## Read back after writing (7:07 PM Pacific, Jan 1 03:07 UTC)

- Relay run 53079111283 (6:58 PM) dispatched the UV022 wake while source workers from 6:39 PM were still running.
- Run 53077133280: requests 38, stored 37 (one PROVIDER_NO_CONTENT), enrolled 51, kept 15, none missed. The new
  records' cutoffs are still ahead.
- The schedule has 40 requests for the times already picked up (through 7:00 PM), so 2 were not yet bought. A later
  wake can still buy them if their window is open; the Day 1 final count (64 planned) settles it.
- Runs 53079142960 (PREPARE) and 53079142939 (PRE) failed again with held shards. PREPARE still registered flights
  in the same tick (26 selected, 7 new).

## Read back at 7:14 PM Pacific (Jan 1 03:14 UTC)

- Releases 136 and 137 are not out. The release-gap check refuses until 04:45 UTC (8:45 PM Pacific).
- PREPARE still fails with HELD_SHARDS (run 53080194817). The safety report of 03:08 UTC (53080194842) alarms:
  two requests not sent; last two hours 14 asked, 14 stored, 10 records due, 7 kept.
- Read in the code, cause still unproven: private retention of later registries is 168 hours, not 1 hour, and
  shards are checked against the code commit staged at cycle signing, not the branch head, so a release does not
  hold them. That makes the deleted-registry explanation noted above unlikely.
- Release 137's SHARD_ codes pass through both merges used by the PREPARE report.
