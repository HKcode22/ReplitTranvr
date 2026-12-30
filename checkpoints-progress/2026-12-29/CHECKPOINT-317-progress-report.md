# Checkpoint 317: history tables verified, switch rehearsed, a restart fault fixed

December 29, 2026. Provider requests: none. Production changes: none by the agent.

## Verified

- History tables: you ran the installer; run 52646743069 answered `UV022_NOTES_WRITER_OK_ROLLED_BACK`
  (item 133 done). The content report ran (52646801515) and counts zero, as expected before Cycle 2.
- Release 91 (80d7902b2): its jobs succeeded.

## Not passing

- Token check (52646871815): the second token still answers HTTP 401. The value stored is not the
  token. Wakes do not depend on it. Item 115 stays open.

## Built

- **Fault fixed (item 136):** a cycle switched off after collecting could not be switched on again.
- **Switch to the next cycle** rehearsed on a disposable database (run 52647984325; item 128).
- **Missing labels** (item 134): differences between labelled and unlabelled rows, lowest and highest
  possible rate, inverse probability weights. Nothing is filled in.
- One-record trace (item 100) and a manifest for each dataset export (part of item 132).
- Item 135 added: the older open failure families need Cycle 2 evidence.

## Cycle 2 date

Unchanged: first paid request Tuesday January 5 (Pacific). Nothing found needs a move.

## Checklist

136 items, 74 done, 62 open.

## Your step (the second token)

On the Mac, with the token itself copied from GitHub's token page (it begins `github_pat_` and is
about 93 characters):

```bash
pbpaste | gh secret set TRAVNR_CRON_RELAY_TOKEN --env travnr-cron-lease-renewal -R HKcode22/TravnrClockRelay
```
