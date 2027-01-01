# Checkpoint 352: alarm catch-up, late failures, fill-count fixtures

Written January 1, 2027, about 4:00 AM Pacific.

- **Items 181, 182.** The alarm check ran only at minute 30 to 39 and listed runs CREATED in the last 70 minutes.
  A missed wake dropped an hour; a job that failed long after its run began was never reported. It now runs on
  every wake and reports alarm jobs in runs that CHANGED since the last wake whose read step succeeded (a day if
  none did). Each failure is reported once. Watch silence is still looked at once an hour, and caught up when a
  wake is missed. Trial against live history at 3:52 AM listed yesterday's two audit alarms; the first live run
  will email them once more.
- **Items 185, 188.** New real-database fixture (tests/uv022-fill-counts-pg.mjs, in CI): absent, duplicate, null
  and present extension rows; an expected key never written counts as 0 held.
- **Item 177.** Overlap: CI's queue density probe runs 16 concurrent workers on the real claim function and
  asserts no task is claimed twice. Failure pace: dispatch-timing test. Live receipts for T-6h still to read.
