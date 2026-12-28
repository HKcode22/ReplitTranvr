# Checkpoint 308: busyness and weather in records, counts, acceptance record

2026-12-28 Pacific.

## Done
- Three inputs added to records: airport busyness from the board, visibility and wind from saved
  NOAA reports. Records now carry up to 6 of the 10 approved inputs.
- Daily report counts which inputs records hold and alarms when one stops arriving.
- Report-reader script fixed (it failed to start on plain Node; my earlier mistake).
- Provider terms position rewritten; feature inventory, comparison with main, survival record and
  Cycle 2 acceptance record written. Checklist carries every point from your file (items 52 to 90).

## Proof
- Practice, moved clock, run 52321814598: record, attestation, outcome request, match, labelled
  bundle, read back after source deletion, both normal and killed-worker runs passed. Kept records
  held arrival lead, status, busyness, visibility and wind 2 of 2; departure shift 0 of 2 because
  the made-up board has no revised time.

## Mistakes caught before release
- The practice check and the live report first read the inputs from the wrong place in the stored
  record; the report would have shown every input empty.

## Not done
- Items 14 to 18, 47, 54 (partly), 56 to 66, 69 (BTS and FAA terms unread), 72, 76 to 86.
- No real request has produced a record or label yet.

## Your steps
Items 39, 42, 70, 78, 79, 83 and the yes or no for item 6. Commands and detail are in
[UV022_CYCLE2_ACCEPTANCE.md](../UV022_CYCLE2_ACCEPTANCE.md).
