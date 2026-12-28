# Checkpoint 306: a labelled bundle is made, and kept after the source is deleted

2026-12-28. Practice database only; no production write and no provider unit.

## Found and fixed
- **No label could have been made.** An outcome answer counts for a short time and the request
  went out too late. Requests now go at each part's end (80-minute parts, up to 20 a day, 40
  units), an answer stays usable for 6 hours, and a signed request is valid for a day at most.
- Outcome request size limits and review and settlement batch limits raised to fit a full day.

## Shown on a database whose clock the test moves
`later-chain-to-labelled-bundle`: source response, records, proofs, enrollment, attestation,
composed outcome request, send, match after the source copy expired, labelled bundle
(value 1, observed), no source value in it, unchanged after source deletion (run 52289671165).

## A dead worker
The same run with each free step's worker killed at every database call (items 24). All recover
on the next run except one: a worker dead between marking a label write and making it. The write
is never repeated (no replay); the settlement job fails, so GitHub emails you, until the signed
approval expires. That label is lost. The rule is unchanged. A killed paid request is never
re-sent either.

## Also built
- NOAA reports saved beside every record wake, on branch `uv022-weather`. Records do not name
  them; join by airport and time. Origin airports only.
- Balance and yield checked after an outcome request too.
- Daily report can use its own read-only login (`scripts/uv022-owner-report-reader.mjs`).
- Relay PR 52: lease renewal asks of alert settings what the audit asks; dry run names
  mismatched fields. The one mismatch is the stored token.
- `scripts/uv022-release-gap.mjs` says whether now is safe to release.

## To read back in production (read only)
The practice run needed the owner of the reservation-proof function to hold the failed-request
receipt table. In production that is true if one login owns both. Confirm with the catalog query
given in chat.

## Waiting on the owner
Relay token secret, report login command, the catalog query. A stored cancelled/unknown reason
(item 6) needs a new table. The 24-hour path (item 14) needs a witness login and reviewer key.
