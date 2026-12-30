# Checkpoint 320: release 114 stopped in CI, time zone rules checked

December 30, 2026. Provider requests: none. Production writes by the agent: none.

## Release 114 did not go live

Its CI run 52757795018 failed on two new clock tests, so the clock's approved commit was not moved.
Release 115 replaces it.

## Correction to checkpoint 319

Checkpoint 319 says Morocco repeats an hour on February 7. That is wrong. The agent's Mac had time zone
rules from March 2026; Morocco stopped changing clocks in September 2026. No zone changes during Cycle 2.
The fix to outcome request cuts stays, because Cycle 3 meets real clock changes.

## What the failure led to

Requests are written in local time. Six places changed their clock rules in 2026: British Columbia, Alberta,
the Northwest Territories, Manitoba, Morocco and Cuba. Production ran Node 24.24.0 with rules 2026e, right
for all but Cuba (changed October 27; in no Node 24 release yet). The six-hourly check now fails when the
rules are outdated. A Cuban airport, if drawn, can lose one hour of its window (checklist 157).

## Also in release 115

- The window-shape check of the analysis plan (section 13) is in the training program.
- Checklist 150 closed: the governing documents are read, with limits written in the audit ledger.
- Cycle 3's dates checked against every time zone (checklist 156).
