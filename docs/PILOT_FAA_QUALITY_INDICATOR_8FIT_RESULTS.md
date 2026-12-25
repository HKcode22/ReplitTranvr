# FAA quality indicator — eight verified actual fits

Run [51704334639](https://github.com/HKcode22/ReplitTranvr/actions/runs/51704334639) exact source e6fc78d908109331e9ee3b6bd164e81813287002, job 159833023861 SUCCESS. Artifact 17817172193, 153445 bytes, independently verified SHA256 aa748685701c4986f354ff5fdff02dcf0895782a60cc58c5cb3a7c46a1b1c7c0. Original cohort 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac; corrected vector 3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec; indicator vector 42814e7b13fdd7110520097478ce532bfcc59348e44639c33c9f17086b58536c. Each target 104438 train, 26126 Jan calibration, 51878 exposed Feb–Mar development; flagged exactly 5485/892/1119. Eight actual fits, 111.081779s parallel fitting/evaluation wall time. Q2 unused; no independent receiver clock.

| Target | Ensemble | Brier | AUC | AP | ECE | Captures / 5215 |
|---|---|---|---|---|---|---|
| Cancel | Corrected 33 | .021970 | .793451 | .135045 | .038564 | 276 |
| Cancel | Flag 34 | .024088 | .794747 | .132942 | .057703 | 271 |
| Material60 | Corrected 33 | .083712 | .725004 | .354770 | .030452 | 1325 |
| Material60 | Flag 34 | .083461 | .727303 | .358368 | .029759 | 1321 |

Paired 59-day descriptive Brier delta cancellation +.002117735 [.001523997,.002521313], M60 -.000251340 [-.000460912,-.000047835]. At 5215 review slots cancellation false reviews 4939→4944, missed 848→853; Material60 false reviews 3890→3894, missed 4259→4263. No automatic promotion; cancellation deteriorated, Material60 mixed. The flag is a useful source integrity diagnostic, not a demonstrated advisor utility improvement. Stop this experiment and do not re-fit on exposed data just to raise metrics. Redirect to original prospective public weather evidence and genuinely different source information. LIVE_CUSTOMER_HOLD.
