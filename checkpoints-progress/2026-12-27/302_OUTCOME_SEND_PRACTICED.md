# 302. Outcome send practiced; one defect fixed (2026-12-27)

## Defect found before any spend
The database reserves units only when a request names the budget its cycle was staged with. The
composer named the review file's fingerprint instead, so every paid outcome request would have
been refused. Fixed: `signedCostSha256` is in Cycle 2's stage settings, a test rebuilds it, and
the practice run compares each signed request with the database row.

## Proven (run 52236339996)
A composed request was signed, reserved against the real functions and budget, sent to a fake
provider and captured.

## Not proven
Matching and the label bundle with composed values, and anything on a real flight.

## Also
Item 44 measured. Item 7 done.
