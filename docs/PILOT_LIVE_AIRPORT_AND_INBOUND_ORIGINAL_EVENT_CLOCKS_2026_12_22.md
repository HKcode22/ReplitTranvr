# Pilot source-time eligible airport state and inbound rotation — 2026-12-23T06:19:26.723Z

## Actual source defect

Previously `depStateAt`, `arrStateAt` and the inbound-rotation/chain feature builder only checked that a departure/arrival actual event timestamp was at or before model scoring T, *not* at or before the timestamp on which Travnr first received that source row. This is a logically stronger form of time-travel leakage than the previously repaired late historical outcome labels. An early source row with a subsequently revised punctual departure could incorrectly overwrite an overdue departure state; an inbound aircraft could falsely be marked landed or counted as previously delayed before its source showed the actual operation.

## Engineering implemented

- `server/live/normalize.mjs`: airport departure and arrival operational `bad` states use event actuals only when finite `actDep/actArr<=seenAt` AND `<=T`. Otherwise the already existing conservative waiting/overdue timetable rule remains.
- `server/live/inputs.mjs`: same event-by-source-receipt constraints on predecessor departed, predecessor landed and earlier connected leg's chain-delay features. An actual aircraft arriving after its first received source row is still unknown at that instant.
- Three new synthetic tests in `tests/live-asof-feature-visibility.test.mjs` explicitly contrast source receipt before event versus receipt after event for both airport movement states and aircraft rotation/propagation.
- Two earlier synthetic positive tests in `tests/live-feed.test.mjs` claimed observed departure/landing from a source row whose `seenAt` was year 1970, long before its 2026 event time. They now use realistic **post-event source receipt** for a valid positive example, retaining expected operational behavior rather than weakening event guards.

Important: `actDep` from the provider can still represent revised time rather than physical gate-out; this patch **does not authenticate** it. Real T−2 original schedule, upstream actual, airport data-use rights, complete original flight labels and longer unseen test remain open. No partner/customer scoring or source call was initiated.

## Verified evidence before this commit

Parent `7b4e048f619e1a09a32315a25df7040f9933adfd`: exact-head offline [#51264417279](https://github.com/HKcode22/ReplitTranvr/actions/runs/51264417279) **536/0** and Mahid + Almurtada [#51264417277](https://github.com/HKcode22/ReplitTranvr/actions/runs/51264417277) **87/0**. The new exact-head CI is PENDING when this report was written. Original 64-fit source retrospective still mixed and not approved for customer promotion; recency six-fit results are also negative/mixed.
