# Separate T90 research — eight actual full fits

Run [#51771433741](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771433741) at bb04c1723385e8caa74bda105ea9e912c81eae83, job 160049478364 SUCCESS. Artifact 17843845906, 167784 bytes, ZIP SHA-256 ae267b5637e822eafb9d074209182983381307c52076fd632cb95790e86e92d5 independently verified. Both target reports and all eight per-fit receipts agree with aggregate, fit rows, elapsed seconds and runner-only weights hashes; source-audit.json equals report sourceAudit. Prior original artifact 17832680408 ZIP SHA 252fc67615e7c6a27f0e043e6b21b95070ec9f007fd08cf6654a4083013f9b9d, original manifest 3403e65f0818df51cdd9b9f272c9a37f1654ac5dba7be6a9252c4994caba3427 and six payloads rehashed independently. T90 vector runner SHA 161af600209c949dfde2d7d10c8778899fe06a8dc7f01fb2eac67a6d9ec20964 (raw vectors/weights not uploaded). Four baseline refits + four T90 fits: 167.396187511 summed fit seconds, 96.110505968 concurrent fit/evaluation wall seconds. 104438 training, 26126 January calibration, 51878 exposed February–March development. 59 days, 5215 advisor slots, all known labels, 1124 cancels and 5584 Material60. No protected Q2 outcomes. Baseline exact reproduced.

| Target | Horizon | ROC AUC | AP | Brier | ECE | Events captured |
|---|---|---:|---:|---:|---:|---:|
| Cancellation | T120 | .801089175 | .159660137 | .022094978 | .045713967 | 325 |
| Cancellation | T90 | .813640602 | .156771580 | .022648185 | .049733713 | 326 |
| Material60 | T120 | .730171712 | .361837305 | .082913007 | .024056134 | 1347 |
| Material60 | T90 | .729403067 | .363352182 | .082744819 | .024937222 | 1309 |

Positive SPC coverage T120→T90 9120/327/3111→9174/326/3130; changed numerical feature rows 103435/26126/51878 (includes age changes, not all newly observed information). Descriptive paired day bootstrap T90 minus T120 cancellation Brier +.000553206218 interval [.000304207192,.000847216121]; M60 −.000168187917 interval [−.000465084478,.000130163445]. Not prospective; M60 Brier interval crosses zero. Mixed, no production model promotion, no repeated horizon tuning on exposed results. Preserve distinct 90-minute implementation and actual independent training, not proof of operational T90 availability. No real source receipt timestamps, rights, qualified schedules, independent outcomes or partner approval. Artifact expires 2027-01-24.
