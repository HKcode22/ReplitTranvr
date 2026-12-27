# Aircraft-model code (`z_model`) for the 2 h and 6 h heads

Training (`scripts/combined-round2/build_extra_hist.py`) coded each flight's plane as the position of its
FAA registry `manufacturer|model` string among the 80 most common strings over every US DOT on-time row
it had, 80 for any other string, unknown when the tail was not in the registry. The 6 h and 2 h trees
split on almost every position (a code of 17 and a code of 18 are different planes to the model), so the
list has to be the same list, in the same order.

The original list and the registry table it came from (`data/faa/tails.parquet`) were not kept. This
folder rebuilds them from the same public sources:

| File | What it is | Source |
|---|---|---|
| `bts-tail-flights.json.gz` | DOT on-time rows per tail number per month, Jan 2025 - Oct 2026 (`<NA>` = rows with no tail) | US DOT BTS "Reporting Carrier On-Time Performance" monthly files (transtats.bts.gov PREZIP), fetched Dec 27 2026, counted by `scripts/combined-round2/bts_tail_counts.py` |
| `parity-tails.json` | The 40 saved training rows (`models/combined/v3/parity.json.gz`) with their DOT tail number and the z_model, z_seats, z_mfr, z_age and z_eng the original table gave them | tail from the BTS October 2026 file, matched on carrier, flight number, origin, date and scheduled departure |
| `model-list.json` | The rebuilt 80-string list, written only when it reproduces all 40 rows | `node scripts/build-aircraft-model-list.mjs --registry <ReleasableAircraft.zip>` |

The registry itself is the FAA's daily download, https://registry.faa.gov/database/ReleasableAircraft.zip
(MASTER, DEREG and ACFTREF files). It is public, but the FAA site refuses downloads from some cloud
machines, so the build takes a local copy of the zip.

What the parity check can and cannot prove: the 40 rows cover 24 of the 81 codes. A list that reproduces
all 40 rows has those 24 positions right and the registry join right (seats, engines, maker, year). The
other positions rest on the DOT counts; the build prints the flights behind each rank, and it refuses to
write a list when the candidate month windows that pass the check disagree on any position.
