# UV022 checkpoint 356 — audit uv022-6.txt: POST holds, blank inputs, Day 2 timing, new checklist items

Written: 2027-01-01 21:10 Pacific (2027-01-02 05:10 UTC). Branch: `uv022-scratch/stop-main`. Production branch `phase6b/data-collection` is still `c4a0c2557` (checkpoint 353). Candidate is `9a8c2c2c6` (checkpoint 355). Nothing new is live.

## What the audit said and what was checked

**1. Blank POST inputs at the failing steps (audit §7, section 9 item 1).**
- Checked `scripts/uv022-outcome-inputs.mjs`. The values `UV022_POST_REVIEWED_ROUTE_BASE64`, `UV022_POST_REVIEWED_ROUTE_SHA256`, `UV022_POST_SETTLEMENT_SCOPE_BASE64`, `UV022_POST_SETTLEMENT_SCOPE_SHA256`, `UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256` and `UV022_POST_ASSOCIATION_POLICY_SHA256` are composed by the `compose` step. They are written to a run-scoped inputs file, and `childEnvironment` gives them to the one child process that runs the runtime script. The step's own environment is blank by design.
- Log of run 53237993828 (POST lifecycle), grepped from the GitHub log: the compose step printed `{"status":"COMPOSED","ready":true,...,"requests":16,"providerCalls":0,"databaseWrites":0}` in each of the three operational jobs. The runtime steps then ended with `UV022_POST_LIFECYCLE_PREFLIGHT_HELD_NO_PROVIDER_NO_REPLAY`, `UV022_POST_SUPPLY_HELD_NO_PROVIDER_NO_REPLAY` and `UV022_POST_REVIEW_ROLE_HELD_NO_REPLAY`. None of them printed a reason code, because production `c4a0c2557` predates the reason-code change.
- Conclusion: the blank inputs are **not** the cause. The composed draft had 16 requests. Production accepts at most 12 entries and 36,000 bytes (the defect fixed in `97682eac9`, tests in `tests/uv022-outcome-request-compose.test.mjs`). This is the most likely cause of the holds. It is not proven until the fixed code runs live and a hold either stops or prints its reason. Checklist item 206.

**2. Day 2 release and acquisition timing (audit §7; section 9 item 7).**
- Read `config/phase6b/cycle-02/phase6-source-day-02.json`: runDayIndex 2, expectedServiceStartUtc 2027-01-03T04:00Z, 192 templates (64 per horizon).
- First scheduled request per horizon, computed from `scheduledRequestUtc`:
  - T-24h: 2027-01-02T03:45Z = **Jan 1, 7:45 PM Pacific**. Last: Jan 2, 12:30 AM Pacific.
  - T-6h: 2027-01-02T21:45Z = **Jan 2, 1:45 PM Pacific**. Last: Jan 2, 6:30 PM Pacific.
  - T-90m: 2027-01-03T02:15Z = **Jan 2, 6:15 PM Pacific**. Last: Jan 2, 11:00 PM Pacific.
- The audit is right about these times. The earlier "9:45 AM" for T6 does not appear in the committed Day 2 plan. I could not find its source, so I am withdrawing it. The 3 AM Jan 2 release is before the first T6 request (1:45 PM), and after the first T-24h request of Jan 1. Checklist item 209 covers moving the release off the owner's computer.

**3. Release gate.** The background waiter (`bv0her65z`) is still sleeping until 2027-01-02 11:00:30Z (3 AM Pacific). Its checks:
- CI runs 53240852935 and 53240852970 (for 9a8c2c2c6): **both green** (all seven jobs, including later-chain T-24h, T-6h, T-90m, the two labelled-bundle tests and both load tests).
- Work HEAD must still equal `9a8c2c2c6`. Any new commit (including this checkpoint) changes HEAD, so the waiter refuses to release. It must be re-pointed to the new commit after that commit's CI is green. Not done yet; see the plan.

**4. Audit figures used in this checkpoint (from the uploaded re-audit, 6:45 PM Jan 1 report, job 164865431636).** 204 enrolled, 165 elapsed cutoffs, 134 verified, 22 overdue READY, 9 WRITE_STARTED_UNKNOWN, 39 future cutoffs. T24 29/51, T6 63/66, T90 42/48. Not independently verified here: these come from the owner's database output, and I have no production database connection.

## Checklist changes (this checkpoint)
- New items 206–213 added (written as open; each states what was checked and what is left). 206 records the blank-input finding above.
- Header now: **213 items: 119 done, 94 open.** After launch 57, Before Cycle 3 8, Later 29.
- Items already covered, not duplicated: 200 (release voids labels), 201 (automatic eligibility), 202 (counts after deletion), 203 (late private retention; the deadline-margin request is included there), 204 (unlabelled use), 205 (SOURCE preflight reasons), 177 and 170 (worker coverage, extended as 207), 164 and 192 (day accounting, extended by 208 and 212).

## Not done in this checkpoint
- No code change. No production change. No release. No database change.
- The release waiter is still pinned to `9a8c2c2c6`.
- Uncovered by this checkpoint: worker coverage (207), acquisition dispositions (208), multi-horizon labels (210), per-record label reasons (211), coverage by region (212), uncertain writes (213), retention margin (203, existing).
