# Checkpoint 344: alarms that reached nobody, and empty answers counted as losses

Written December 31, 8:19 PM Pacific.

## Alarms never arrived (F071)

GitHub emails a failed run only to whoever started it. The relay starts the wake with the owner's token; the
wake starts every worker with its own token, so workers belong to `github-actions[bot]`. Of the last 100 runs
on the release branch, 9 were the owner's and 91 the bot's. The hourly loss alarm and the daily report failed
several times tonight and no email was sent. Earlier emails came from runs started directly.

Repair: job `uv022-alarm-to-owner` runs inside the wake (so the owner's), once an hour, and fails if the watch
or the daily report failed in the last 70 minutes, or if the watch has not run for 150 minutes inside a
collection window. Runs are now named by what they were asked to do. A dry run against tonight's runs found
the alarms that had not been sent. Not yet released; whether the email arrives must be read after release.

Main's retention failures did send email, every 10 to 20 minutes, all unread. Stopping main also ends that
noise.

## Empty answers counted as losses (F072)

At 8:08 PM the watch said 4 of 18 airport lists were not stored. The purchase runs show the provider answering
"no content" (HTTP 204) for some windows: a real, empty answer with nothing to store. The watch and the daily
report now leave those out of what is owed and show them as `boardsEmpty`. Other members read
`SOURCE_PREFLIGHT_UNAVAILABLE`: the read-only check before purchase failed and nothing was bought; release 137
tries it three times and says why (item 163). The two "requests not sent" match those.

## Other readings

- Daily report, Day 1 so far: planned 384, requested 51, stored 47, enrolled 51, preserved 20. Records whose
  cutoff has not passed are in the enrolled figure; release 138 adds an `overdue` column to separate them.
- Weather inputs were 0 of 21 (F064, repaired in release 136).
- Logs show `*` for the digits 0 and 1 in counts because some on/off settings are stored as secrets
  (item 169, open).

## Commands for later

After the branch is released, both branch deletion jobs have succeeded and main's schedules are off (item 174),
the owner runs in the Replit shell:

```bash
git fetch origin && git show origin/phase6b/uv022-clean-restart:migrations/staged/V0133__phase6_private_derived_proof_metadata_class_v39.sql | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
```

Use the branch's current name if it has been renamed. Set `P6_PRIVATE_EPOCH_DEADLINE_PROFILE` to
`V0133_DERIVED_PROOF_METADATA` first. Do not run it while main still deletes.

## Checks

Node tests no failures (1,758), governance verify passed, release audit with no unclassified file. Full CI on
the scratch branch was started and had not finished when this was written.
