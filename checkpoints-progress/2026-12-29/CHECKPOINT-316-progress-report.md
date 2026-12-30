# CHECKPOINT-316: two commands for you (Tuesday Dec 29, evening Pacific)

Release 90 is live with all jobs succeeded. Release 91 (content report, records) was started after it.
Checklist: 133 items, 70 done, 63 open. Before the first request: 2, 3, 79, 83, 91, 115, 133.

## 1. Create the two history tables (item 133, before Jan 5). Replit shell

```bash
cd ~/workspace/uv022-run && git pull --ff-only && npm ci --ignore-scripts && UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-owner-research-tables.mjs --apply
```

It should print `UV022_RESEARCH_TABLES_READY`. It adds tables to the research schema and changes no
existing table or row.

## 2. Store the clock token correctly (item 115). Mac terminal

Paste the token from the cron-job.org jobs' `Authorization` header, without the word `Bearer`.

```bash
gh secret set TRAVNR_CRON_RELAY_TOKEN -R HKcode22/TravnrClockRelay --env travnr-cron-lease-renewal
```
