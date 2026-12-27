# T-6h and T-90m records without a T-24h record

Adopted 2026-12-27 by an AI agent under the owner's written delegation of that day.
This is a technical review, not an independent human signature.

## Decision

A T-6h or T-90m record may be collected when no T-24h record exists for the flight.
T-24h is then recorded as not observed. It is never filled in afterwards.

## Basis in the governing documents

- `CONFLICTS_AND_PRECEDENCE.md` item 6: an independently reviewed standalone T-6h may
  proceed without T-24h, T-90m or optional weather and ADS-B.
- `PHASE_5B.md`: standalone and paired regimes may coexist under reviewed scopes, and
  T-24h is not universally mandatory.
- `PHASE_6B.md`: an independent valid base PRE record must not require optional peers.
- Amendment E: T-6h departure delay is the primary endpoint.

## What this changes

Cycle 1 required a T-24h witness for conditional T-6h and T-90m records. Cycle 2 has
no T-24h producer, so that rule would leave the primary endpoint empty.

## Limits

- The cutoff stays the departure time minus 6 hours or 90 minutes.
- The source must have been received before the cutoff.
- The missing T-24h record is carried with the row, so analysis can separate these rows.
- To withdraw it, remove `standaloneLater` from `pre-capture.json` and rebuild the
  cycle package. Rows already collected keep their label.
