# Verified material ranking, portable candidate and weather coverage — Dec 18

[Run 50300751124](https://github.com/HKcode22/ReplitTranvr/actions/runs/50300751124) succeeded; exact head c240e48b42a71b91051103779b0c6d5ceb3386bd. Artifact 17230149990, ZIP SHA 951c784c2da94280aeaa423593b5d93e1f3b8c575f8c88c3cbc99b5992485d20. Same 90,629 development flights, 8,021 material outcomes, 91 dates. No holdout evaluation. Four synthetic Python/Node parity cases passed. Candidate JSON SHA cbb17052299892ef01fdde4f4421c0adb0756f26472148b83b71524ba058ef38 (1,067,303 bytes). Not promoted. Sparse logistic AUC .69070, Brier .16621 on composite, gradient boosting .70166/.16398. 

| Daily budget | Reviews | JS composite captured | Separate material captured | Cancellation-only captured | Random expected |
|---|---:|---:|---:|---:|---:|
| 5% | 4484 | 766 | 842 | 723 | 396.8 |
| 10% | 9019 | 1411 | 1588 | 1290 | 798.2 |
| 20% | 18090 | 2674 | 2901 | 2296 | 1600.9 |

At 10% separate material ranker precision 17.61%, recall 19.80%, 7431 false reviews and 6433 missed events. This is improvement over the same JS baseline, not useful customer performance yet. Direct material classifier and richer features are next.

[Weather run 50301369309](https://github.com/HKcode22/ReplitTranvr/actions/runs/50301369309) passed acquisition (artifact 17229177138; SHA 612c33ea98a28690a469e28c0cb8d873269375d73586eebb39e98c6fa42fad65). Actual archive 273,439 bytes, STL 93 issuance groups/1207 flights, ORD 101/7475, ATL 136/6082; **0 of 14,764 flights matched** strict explicit FM-interval rule. All no-unambiguous-FM. No model weather features, no source receipt proof. Next inspect ftype and interval end coverage, raw prevailing validity and amendment semantics. Do not relax to actual weather or treat zero match as source unavailable. 
