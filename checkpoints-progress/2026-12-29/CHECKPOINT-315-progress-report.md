# CHECKPOINT-315: Tuesday Dec 29, evening Pacific

## Where to look

- Checklist: `checkpoints-progress/UV022_GOVERNANCE_REMAINING_WORK.md`: 132 items, 70 done, 62 open.
- Acceptance report: `checkpoints-progress/UV022_CYCLE2_RELEASE_ACCEPTANCE.md`.
- Newest copies: branch `uv022-scratch/outcome-wiring`.

## Since CHECKPOINT-314

- Release 89 finished: CI and all jobs succeeded.
- Release 90 started: resume after a stop, reading age, history-table check, checklist, reports.
- Automatic switch to the next cycle built and unit tested (item 128). It is off, writes nothing without
  your standing approval, and has not been rehearsed on a database.
- The gap between cycles is now 13 days. With 6 days, signed private packets (held up to 7 days) would
  still exist on the next cycle's deadline and the switch would have failed.
- Weekly content report built (item 131), counts only.
- Model release criteria and rolling folds fixed before any outcome (items 129, 130).
- Backup clock: my merge of relay PR 55 stopped its UV022 wake for about 15 minutes. Fixed. Nothing was
  due. The rule is now: move `P6_RELAY_APPROVED_EXECUTABLE_SHA` with every relay merge.
- Relay token expiry is checked daily. The wake token expires 2027-03-20, which is fine.
- Correction: item 39's read-only check had left the token out of its comparison. The stored secret
  `TRAVNR_CRON_RELAY_TOKEN` is not a valid token. Renewal does not use it.

## Your commands

One command now. It asks for a value: paste the token that is in the two cron-job.org jobs'
`Authorization` header, without the word `Bearer`. Do not send it to me.

```bash
gh secret set TRAVNR_CRON_RELAY_TOKEN -R HKcode22/TravnrClockRelay --env travnr-cron-lease-renewal
```

## Your steps without a command

- Item 79: read your plan's name, price and renewal on the RapidAPI billing page.
- Item 83: agree the shared units with Mahid and Almurtada.
- Item 91: read the acceptance report, then accept or refuse.

## Later, not now

Before February 18: one signature for the standing approval, after Cycle 3's code is final.
