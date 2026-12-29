# CHECKPOINT-311: the postponed Cycle 2 calendar is staged, not yet switched on

2026-12-29. **Cycle 2 is off.** No provider request and no units used.

## Done
- The owner signed the replacement calendar (first service 2027-01-06 UTC, first request
  2027-01-04T23:45Z, 42,602 units). Both signatures and both digests verified in code.
- Recorded: `seed-witness-2027-01-06.json`, `calendar-signature-2027-01-06.json`, the settings
  and 31 day plans.
- Old calendar set aside in production: turnover run 52507359330, batch
  `ac6e1ed4-87a3-4f42-a817-fa5e941638ee` (restorable). It had no draws and no published days.
  `UV022_ABANDON_UNFINISHED_CYCLE` was set for that run only and then removed.
- New calendar and budget staged disabled: runs 52507560788, 52507655578. Full read-back
  match: run 52507798826. Stage `7dd1a359...`, cost `d02f7bc5...`, ceiling 49,468 units.
- Package built on GitHub, nothing stored: run 52507881082.

## Releases
- 75 (`aa31c1207`): green.
- 76 (`f2f435192`): stopped in CI. A producer test pinned the old first day.
- 77 (`9707b01b8`): CI green. Stopped at the permissions comparison, because production still
  held the old cycle while the settings named only the new one. The check was not changed.
  The relay pin is therefore still `aa31c1207`, so the clock starts no UV022 job until the
  release is finished. Finish it after the package is installed.

## Next
1. Install the package (waits for the owner's yes to download it), preservation row.
2. Finish the release (permissions plan, relay pin, three jobs).
3. Switch on and read back. All before the draw, 2027-01-03 16:00 Pacific.
