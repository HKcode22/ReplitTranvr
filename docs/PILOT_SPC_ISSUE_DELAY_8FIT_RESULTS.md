# SPC issue availability sensitivity — eight actual full fits

Run [#51760803320](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760803320) at 2a1e0c5179313b1a0b39fefae4d04b77c2b4d270, job 160015314651. Artifact 17839995877, 168519 ZIP bytes, SHA-256 b564bb490ace7d08db81493fb5abd39be34e324240dbe0b49a9abe30074d416b independently verified. Aggregate and both target reports agree, all eight actual fit receipts match rows/time/runner model SHA. Prior original artifact 17832680408 ZIP SHA 252fc67615e7c6a27f0e043e6b21b95070ec9f007fd08cf6654a4083013f9b9d, manifest 3403e65f0818df51cdd9b9f272c9a37f1654ac5dba7be6a9252c4994caba3427 and all six original payload hashes independently rechecked. Exact previous cohort and 30-minute comparator reproduced. No new SPC requests. 104438 training, 26126 Jan calibration, 51878 exposed Feb–Mar development per fit. 197.264088906 summed full fit seconds, 112.184520279 parallel fit/evaluation wall seconds. 130 recent full fits cumulative, separate four calibrators in earlier study.

| Target | Buffer | ROC AUC | AP | Brier | ECE | Known captures at 5215 slots |
|---|---:|---:|---:|---:|---:|---:|
| Cancellation | 30m | .801089175 | .159660137 | .022094978 | .045713967 | 325 |
| Cancellation | 90m | .806137749 | .151749772 | .022653801 | .049411257 | 326 |
| Material60 | 30m | .730171712 | .361837305 | .082913007 | .024056134 | 1347 |
| Material60 | 90m | .732049815 | .362598085 | .082949893 | .026254869 | 1334 |

Source-positive train/cal/dev counts 9120/327/3111 → 8962/327/3068. Changed rows 158/0/43 all lost positive coverage. Strict vector SHA cd8f5824cb734d4c7fa880015888672397a4e934f7c6cf2f68ae69068e1bb0ec. Paired 59-day descriptive bootstrap 320 replicates, strict-minus-original Brier cancellation +.000558822919 interval [.000266225699,.000880543811], Material60 +.000036886417 interval [-.000220248629,.000322292901]. Slight AUC improvement does not establish better probabilities or advisor utility. No additional buffer optimization on this exposed cohort. No proof either policy reflects historical receiver availability; actual original contemporaneous custody still required. No independent holdout, Q2 outcomes, model promotion or customer use. Raw vectors/weights not independently retained, only runner hash and aggregate evidence; artifact expires Jan24 2027.
