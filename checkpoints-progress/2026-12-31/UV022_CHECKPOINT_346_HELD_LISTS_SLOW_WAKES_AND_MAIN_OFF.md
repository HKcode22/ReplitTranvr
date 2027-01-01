# Checkpoint 346: held lists, slow wakes, main switched off

Written December 31, 11:45 PM Pacific. Follows checkpoint 345.

## Repaired and released (ec1eb13b, e70f04b6)

- Held flight lists (F066) were finished 24-hour lists: SHARD_T24_REGISTRY_CLOCK. They now count as elapsed.
- From about 2 PM to 7 PM the wake came every 20 to 30 minutes while record sessions lasted 12, so records
  due in the gaps were missed (Day 1, 24-hour: 22 of 51 enrolled). Sessions are now 30 minutes, job limits 45.
- The practice run failed on two things of mine: a report grant it did not have, and a read time in the cycle
  counts. Both fixed; run 53100244370 passed every variant.

## Main

Relay pull 59 merged (pin `21405e0b1b1d78336068888c9ede259dc03d13e5`), `TRAVNR_UV022_MAIN_RETENTION=0`, and
`phase5-primary-fids-expiry-no-provider.yml` disabled on main at 11:29 PM. To undo: set the variable to 1 and
enable that workflow. The managed Cron backup and the Pilot workflows were not touched.

## Read in production

- Weather: collected and published for 4 airports.
- Two job failures at 9:58 PM and 10:38 PM fell inside releases, while approved versions were changing.

## Open

Why the wake slows; the 3-minute writing window (item 170); masked 0 digits in public logs (item 169);
V0133 and the report grant (owner, item 173); branch rename.
