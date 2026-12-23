# Travnr pilot — absent airport operational source must remain unknown

At 2026-12-23T06:21:51.098Z (Tuesday, December 22, 2026 at 10:21:51 PM PST), authorized `pilot` source parent `132d08901fb7b800f68ed6fefd2aed9ba9b756f3`.

## Actual engineering gap

An incomplete origin, destination or inbound upstream airport board did not qualify a real zero-traffic feature: `buildInput` previously returned numeric n=0 / bad=0 and real 0 bank demand, even while appending a missing-board warning. That confuses unavailable provider observation with proof no flights/departure disruptions were recorded. At overnight destination arrivals, the departure local date can differ from the next arrival local date, so one blanket destination board flag cannot qualify both source families.

## Changes implemented

- `server/live/inputs.mjs`: classify origin local flight-date board, destination local departure board and destination scheduled arrival-date board independently. For each incomplete board, replace related count numerator/denominator with **null** and airport pressure/demand/cancellation extra values with **null**; preserve real 0 on separately qualified complete boards.
- An unidentifiable inbound upstream airport or a known airport with incomplete board can no longer supply an invented 0/0 disruption count; report separately as a missing source.
- `tests/live-overnight-destination-source.test.mjs`: three new negative and positive synthetic tests. Corrected a previous overnight missingness assertion to require null counts; corrected a separate future-observation test to declare complete synthetic board coverage before asserting a genuine zero bank.
- Original Mahid and Almurtada peer model encoder and trained weight blobs remain untouched. Importantly the **old encoder can still numerically default null count blocks to zero**, so the source-structure health report rather than finite score alone must flag untrusted data. This is not a change to model weights or an independently measured lift.

## Existing evidence and next action

Previous exact-head `132d08901fb7b800f68ed6fefd2aed9ba9b756f3`: [offline #51264642250](https://github.com/HKcode22/ReplitTranvr/actions/runs/51264642250) **539/0**; [combined team #51264642179](https://github.com/HKcode22/ReplitTranvr/actions/runs/51264642179) **90/0**. New commit CI pending when authored.

A truly useful two-hour prediction still needs provider rights, original airline schedule at cutoff, actual aircraft assignment, genuine airport source receipt/completeness and independently evaluated later flight outcomes. Historical 64-model FAA/TAF gain and recency studies are already exposed. No customer promotion. `customerReady=false`.
