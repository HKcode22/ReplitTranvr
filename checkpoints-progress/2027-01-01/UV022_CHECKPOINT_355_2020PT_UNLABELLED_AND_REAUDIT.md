# Checkpoint 355 — 2027-01-01, 8:20 PM Pacific: why records are unlabelled, and the 6:54 PM re-audit

## Why there are no labels
1. Our failure: no outcome was ever bought (checkpoint 354, item 198).
2. By design: only 6-hour records are labelled.
3. Day 1's 6-hour records cannot be labelled later. Their attestations are tied to the old code ID, and the
   link back to the flight is deleted with the source, within about a day.

## The re-audit's points
| Point | Finding |
|---|---|
| Blank outcome settings in the failing steps | Expected: each run composes them from the day's published windows. The failure was the size limit. |
| Cancelled workers at 6:19 and 6:28 PM | The 8 sampled runs had no steps: replaced while waiting in the queue. Coverage of every window is still unproved (items 170, 171). |
| 90-minute records verified before their cutoff | Correct: a record must be saved before its cutoff. |
| Source preflight unavailable, twice | Cause unknown. The reason code was dropped before printing; fixed (item 205). |
| Private cleanup late | Item 203. |
| Nine unconfirmed writes | Item 201. Training drops marked records. |
| Counts shrinking after cleanup | Fixed for stored answers (item 202). |

## Unlabelled data
Training now reports a self-training comparison on the training days only (item 204). Nothing is invented: guesses
are never stored, and validation and test use real labels only. With no real labels at all, no supervised model
can be trained or checked.

## Release
Queued for 3:00 AM Pacific Jan 2. Not deployed yet.
