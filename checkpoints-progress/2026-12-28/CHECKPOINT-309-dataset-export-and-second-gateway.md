# Checkpoint 309: dataset export, second gateway, dictionary, load result

2026-12-28.

## In this release
- The contract test now expects the airport busyness value that the software fills
  (the release of `ac2bd2fe2` failed that one job).
- `scripts/uv022-phase7b-dataset.mjs`: records and labels as one file, counts of present and
  missing inputs by horizon and split, test labels sealed.
- `server/collection/marketplace.mjs`: the API.Market request shape, stored key name
  `AERODATABOX_API_MARKET_KEY`. Nothing that pays selects it.
- `config/phase6b/feature-dictionary.json` and its readable table (version 1).
- Review of the pilot branch's engineering for reuse.

## Runs
| Check | Result |
|---|---|
| Offline CI, five jobs, commit `6056bddb2` | passed (52324319980) |
| Moved clock to labelled bundle, steady and dying worker | passed (52321814598, 52324103139) |
| 32 and 96 flights on one cutoff | all written on time, last 176 s and 145 s before it (52320688506) |
| 24-hour probe | stops: the record producer leaves 24-hour flights out (52323815193) |

## Not done
- No 24-hour records.
- The dataset export and the API.Market request have not met real data.
- Real requests, first label and coverage comparison wait for Cycle 2.
