# S298: Cycle 2 switched on; early warnings; pre-deployment list rewritten

2026-12-27. UV022 is **not ready**.

- Cycle 2 switched on with the owner's calendar signature, run 52123038487
  (status CYCLE_SWITCHED_ON, no provider call).
- Fixed in the yield alarm released earlier today: a cycle switched on before its window no longer
  reports a failure.
- The alarm now also reports overdue requests and an unpublished day, and it and the free balance
  check run right after every paid request as well as every six hours.
- Deletion jobs on main read back clear about every 10 minutes.
- Found: no outcome-label settings or driver for Cycle 2; no job makes 24-hour records although a
  third of planned requests are for that horizon. Both are now at the top of the remaining list.
- Backup timer renewal waits for the owner's approval click (runs 52120490893, 52120500048).

Nothing removed. No production schema change.
