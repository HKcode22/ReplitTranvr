# Checkpoint 350: the 2:10 AM audit, claim by claim

Written January 1, 2027, about 2:50 AM Pacific.

| Claim | Verdict | Evidence |
|---|---|---|
| Workers fail on approval pins (four runs, 12:59 AM) | Was true for minutes | All started between the old and new pin during a release. No pin failure since 2:15 AM |
| Latest packet producer failed at 1:59 AM | Same cause | A run straddling the 1:49 AM release |
| Weather returns ROLE_PLAN_SCOPE | Same cause; works now | Run 53125702155: 4 airports collected and published |
| Approved code 181a184c, head e92e24bd | Out of date | Relay approved e92e24bd at 2:14 AM |
| 22 overdue records unreconciled | Reconciled | Run 53125744175: 21 never claimed, 1 write unknown |
| 29 verified against 30 fragments | Explained, not proven per row | The one WRITE_STARTED_UNKNOWN task has a write, so its fragment is the likely 30th |
| Releases interrupt workers | True | See below |
| A quiet two hours can hide earlier losses | True for the hourly line | The watch now also prints records due and kept since the cycle began |
| Alarm delivery unproven | Now proven | Wake 53126752426 raised the audit failure; GitHub's email arrived 2:39 AM |
| First T6 not yet verified | Open | Purchase 9:45 AM |

## Found while checking

- **My own earlier fix had a flaw.** A session started during a release holds outdated approvals and fails every
  attempt; after checkpoint 349's change it would have held the queue for 30 minutes. It now hands over after
  11 minutes of unbroken failure, just over one wake interval.
- **Clock audit failing falsely** since the relay changes (runs 07:40 and 10:41 UTC). Fixed in relay pull 61;
  relay pin f9ce1e87; the next wake and the audit passed. It still reports acknowledgements, not proven runs.
- **Live-label rehearsal 53116567926** failed because one real flight had no arrival time. The check now allows
  that on live data only. Not rerun (it costs units).
- Releases cannot be timed to interrupt nothing: attestation and record sessions run all day. The release gap
  guard keeps releases away from record windows; the hand-over above limits the cost outside them.
