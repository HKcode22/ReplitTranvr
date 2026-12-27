# Pilot historical operational feature as-of source-event integrity — 2026-12-23T06:18:03.024Z

## Source problem discovered in actual implementation

`legSeenBy(row,T)` only checks that the *row's source receipt time* was <= T. In `logFeatures`, merely seeing the containing source row could therefore count a later departure/arrival event from the body as an earlier observed positive/negative, even when that actual event was after the source's `seenAt` or the current scoring cutoff. A flight with a forecast arrival after source receipt could be miscounted as a completed no-delay arrival in an earlier historical rate, and actual cruise-minute/taxi metrics could be trained using events the receiver never saw by that cutoff.

The same as-of issue affected `eveningBefore.z_prev_last_arrdelay`: it used `outcomeOf(last)` even when that last leg's actual arrival was timestamped after first source receipt.

## Implemented

- In `server/live/inputs.mjs`, historical `logFeatures` only builds `z_org_d1`, `z_dst_d1`, and `z_orgcar_d1` observed outcome denominator from a genuinely prior-to-`T`, prior-to-source-receipt event clock (or explicitly observed cancellation/diversion in source). **Arrival-only actual events must be observed to count DOT negatives.** Unknown events are not silently counted as negative.
- Route `z_pad` / `z_pad_ratio` now require actual departure AND arrival event timestamps <= source receipt and <= scoring T and chronologically possible.
- Airport historical taxi now requires departure proxy and the implied runway event (`actDep + taxiOutMin`) to precede first source receipt; never accept a taxi duration whose endpoint was future relative to its record.
- `eveningBefore` previous actual arrival delay is null unless its arrival event was already recorded. Aircraft operational source validity and historical BTS gate-out semantic differences remain open.
- Three source-free synthetic regressions protect event clock validity, trusted cancellation, five-record historical padding/taxi aggregates and evening prior-aircraft arrivals.

No original team model weights, evaluation labels, providers, customer alert delivery, paid budget or production DB changed. This is **feature correctness**, not new model improvement: same saved v2 encoder still uses some defaults and historical provider estimates are not fully authenticated BTS gate-out. New scientific evaluation needs a genuine later independent comparison window and original source issued/received-T−2 provenance.

Original prior exact-head [offline #51262216289](https://github.com/HKcode22/ReplitTranvr/actions/runs/51262216289) **533/0**, [team #51262216264](https://github.com/HKcode22/ReplitTranvr/actions/runs/51262216264) **84/0**; new commit CI unverified at authoring.
