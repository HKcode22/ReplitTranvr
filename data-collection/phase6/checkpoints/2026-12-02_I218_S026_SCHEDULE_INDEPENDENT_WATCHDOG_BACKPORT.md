# I218/T215 — S026 existing-lease cleanup independent of daily PRE schedule

Existing I195/T192 #998 is deployed; current main 328d9b84f7afcd377624952d03e6062fe34c0ad2 actual watchdog runs 47030468599 and 47031723965 succeeded. Those are not native cron recurrence proof or evidence of failure with the daily schedule disabled. This isolates the remaining, already implemented I218/T215 scope from #997 ecc5ae1de91ea5d3f3f9af5780bccda7e0c0ba71 atop #1003 4f7772a2676a2cb976be7ccb017800daa272eafe; no new F/I/T/C/S identifier.

- Apply only the reviewed #997 watchdog workflow and two server-module hunks, preserving the production #998 comments and retaining both original I195/T192 tests. Insert all three existing T215 cases (mock restricted reaper, path-limited offline CI, actual Bash preflight).
- Cleanup-only mode accepts independently disabled daily PRE schedule only with absent active SOURCE trust material; explicit separate watchdog approval, exact code lineage, rights, freeze, STOP, restricted V0092 reaper and UNKNOWN-no-replay rules remain. No queue claims/enrollments, new provider calls, paid launch, new role, database migration, or scientific acceptance. Invalid schedule flags and unexpected SOURCE authority still refuse.
- Require exact-head hosted offline watchdog regression and V6 reviewed-source equivalence. Draft stacked on #1003; do not merge until #1003 actual coordinated cutover, exact current-main integration, applicable CI and owner release authorization. Native scheduling and actual recurrence remain VALIDATION_PENDING.

## Exact #997 successor verification

The exact successor `ffeebbe9220b5852a7583b3871b8d5e97633f23d` passed offline watchdog-safety job [144034265040](https://github.com/HKcode22/ReplitTranvr/actions/runs/47042554136/job/144034265040). That job executes `tests/phase5_cd_github_lease_watchdog_offline_v39.test.ts`, with provider and database connection variables empty and the paid arm set to `0`; the protected reaper job was skipped on the pull request. I218/T215 is ENG_CLOSED for tested code only. Deployment, native schedule reliability and actual recurrence remain pending; no live reaper was run here.
