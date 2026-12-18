# Separate cancellation and operated-delay targets — verified 2026-12-18 UTC

[Successful run 50272965698](https://github.com/HKcode22/ReplitTranvr/actions/runs/50272965698), code 58035507e561972df0727acb35b1a22e3f1a3791, artifact 17218579646, ZIP SHA-256 15900f10f6744a4930b7c6848e381798a13c5fd60f6f3d9b99540452ceca5032. Downloaded and inspected actual separate-targets.json and cohort.json. 34 sources, 20,002,715 parsed, 3 excluded, 1,000,000 sampled; 704,018 train, 173,936 Jan–Jun development, 122,046 held out, no holdout export or evaluation. April–June comparison 90,629 rows. Known cancellations: 1,020; 89,609 operated rows with finite reported departure minutes. Conditional fit: 693,867 operated rows. Target population limited to original composite-eligible cohort.

| Target | Positive eval rows | Brier | Constant Brier | AUC | AP |
|---|---:|---:|---:|---:|---:|
| Cancellation | 1020 | .011069 | .011138 | .68254 | .03118 |
| Operated >=15 min | 20481 | .159590 | .176594 | .70476 | .40692 |
| Operated >=30 min | 13528 | .120187 | .128268 | .69638 | .27515 |
| Operated >=60 min | 7001 | .070276 | .072025 | .67738 | .14081 |
| Operated >=120 min | 2694 | .029031 | .029162 | .66250 | .05448 |

At .35: zero cancellations caught (2 false flags); >=60-minute conditional delay caught 21/7001 (95 false flags); >=120-minute caught zero. One shared threshold is scientifically inappropriate. Cancellation baseline AP is .01125, severe delay >=60 baseline AP .07813. Small Brier gains on rare outcomes do not imply useful operational alerts.

Median absolute-error mean 19.286 min vs constant 20.168 min. Nominal 80% q10–q90 interval covers 77.39%, mean width 54.16 min. Raw exceedance nonmonotonicity 1.75%; raw quantile crossing 0.0089%. Ordering is a consistency projection, not proof of calibration. All metrics development-only; no real gate-out evidence, prospective validity or independent final test. No weights exported from this run. Next evaluate material-event ranking under an equal daily review budget; don't use arbitrary .35 across targets. 
