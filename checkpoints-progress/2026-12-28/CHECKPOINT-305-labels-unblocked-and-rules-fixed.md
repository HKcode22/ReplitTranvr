# Checkpoint 305: labels unblocked, rules fixed before outcomes

2026-12-28. On the draft branch `uv022-scratch/outcome-wiring`; not yet released when written.

## Defects found and fixed
- The signed review and settlement jobs asked for the fragment-reader login under a name with no
  secret and not in the role plan. No label could have been settled.
- A flight without a leg ID, if ever marked not private and not charter, would have got a record
  that could never be verified or labelled.
- The record producer reported success after a truncated scan, an unreadable proof or a missing
  receipt.
- An unreadable verified-record count raised no alarm.

## Changed
24-hour requests paused (reversible). A 90-minute practice run added. Daily report counts outcome
units and label bundles. Targets, splits and label scope fixed. Provider terms, review and backup
arrangement and what survives for Phase 7B written down.

## Not done
No new real-flight run. Weather, ADS-B, history and the 24-hour path are not collected. A full
outcome-to-bundle run on composed values does not exist. The provider has not said training on the
kept rows is allowed.
