# Audit of Mahid's and Raya Media's work, January 1, 2027

Plain-language findings. "Fixed" means a test reproduced the problem first and passes after the change.

## Raya Media: agency integration
Read: `server/integration/` (booking API, keys, private files, webhooks), advisor rebooking options, departures-board alternatives. Not read: the email parser and the rules engine.

| # | Finding | Effect for a real agency | State |
|---|---|---|---|
| R-A | Every write kept a receipt; the store holds 128 | The API would refuse all writes after 128 | Fixed for writes without a retry ID |
| R-B | Alert events ignored booking status | An alert could go out for a cancelled booking | Fixed |
| R-C | Alerts matched on trip and position only | An old alert could attach to a replacement flight | Fixed |
| R-D | Requests with a retry ID are never expired | 128 of them still fill the store | Fixed: 72-hour retry window |
| R-E | The whole booking file is re-checked on every read | 34 ms at 100 bookings, 157 ms at 500, 301 ms at 1,000, several reads per request | Fixed: repeat read of 500 bookings takes 3 ms |
| R-F | A wrong key costs a slow hash before any rate limit | Someone could slow the server by guessing keys | Fixed: 20 wrong keys a minute per address |
| R-G | Webhook delivery has no lock | Two runs at once could send twice | Fixed within one process |
| R-H | Webhook address check does not resolve names | A name pointing at a private address would pass | Fixed: checked when sending |

Good: keys are stored only as salted hashes, personal fields are refused, sending is off by default, and the departures-board options refuse stale or contradictory data and never claim seats or fares.
Limit: rebooking options are nonstop only, with no fares or seats.

## Mahid: live experiment
Read: the per-horizon alert line change, the runbook, preflight checks. All 525 `tests/live-*` tests pass locally. Later the same day M-A and M-B were fixed on `pilot`. With the setting unset, as by default, behaviour is identical; a running deployment changes only if redeployed.

| # | Finding | Effect | Suggestion |
|---|---|---|---|
| M-A | A malformed `LIVE_ALERT_DOT_LINES` passes `--check`, then throws while building each alert | No advisor alerts; frozen scores are still saved | Fixed: falls back to the shared lines and warns |
| M-B | `live-explain` ignores that setting unless `--dot-lines` is also given | Grading can use different lines from the alerts sent | Fixed: defaults to the run's setting (recording it per run is still open) |
| M-C | The proposed lines were motivated by one live run with 26 late flights | Too few to choose a line | Choose lines on historical predictions, then check live |
| M-D | Official model inputs cannot be rebuilt from pilot branch files alone (the base feature code is on an old branch) | Hard to verify or compare the official model | Copy that code into pilot with its fingerprint |
