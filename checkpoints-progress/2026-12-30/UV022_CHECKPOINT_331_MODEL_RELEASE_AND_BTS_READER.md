# Checkpoint 331: model release identity, scoring type check, BTS history reader

2026-12-30 (Pacific). Prompted by the owner's pasted audit of release 126.

## Done

| Item | What | State |
|---|---|---|
| 132 | Model releases carry their own identity; the test step proves it scores the chosen model | built, tested on made-up rows |
| 106 | Scoring declines a mistyped input, which was filled in as missing without notice | fixed, tested |
| 59, 64 | As-of BTS history rates from a monthly file | built, tested on made-up rows; no real file read |
| - | Acceptance report: paused 24-hour wording and first-request date corrected | done |

Python tests: 12 passed. BTS tests: 6 passed. No item is ticked: each needs real rows.

## Not done, and why

- BTS reader: column names are from the published BTS layout and have not been checked against a
  downloaded file. Using its rates in records needs a registry file, a table and the owner's approval.
- BTS cannot label our records: kept records hold no flight identity, and BTS publishes months late.
- Packet B licensed store: off until a plan allows it.
