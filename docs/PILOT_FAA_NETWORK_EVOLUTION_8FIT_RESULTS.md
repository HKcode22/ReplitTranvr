# FAA network evolution — eight actual matched fits, December 24

Run [51568189652](https://github.com/HKcode22/ReplitTranvr/actions/runs/51568189652), job 159380034279, source 2e8bbce8f46b0f85245207bcc499929d2af1c32f, success. [Artifact 17762486517](https://github.com/HKcode22/ReplitTranvr/actions/runs/51568189652/artifacts/17762486517): 157452 ZIP bytes, independently downloaded SHA256 092f621840241ec4c6f726e6d556f616d786f8f6839cc105cf6a3a960f34abb9 matches GitHub; report.json SHA256 7018e83d089a9f1d38d60cc8f43699a3b7587e530081fb20b4c63b4900a32702. Cohort SHA256 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac; exact previous network vector 9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78; new change vector 85da7d981500e52c7a03d405c9990f9a79468c540e2e8ab78eea3349ebcd2f18. Original 263176, train 104438, January calibration 26126, Feb-Mar exposed development 51878, no Q2 fit/evaluation. Paired retained notice counts: 75825 train,12457 calibration,23898 development. Source 25.821 s, fit/evaluation wall 111.879 s, eight individual fits summed 197.142 s (rounded). No additional weather or paid calls.

| Target | Learner | Features | AUC | AP | Brier | ECE | Captures at 5/10/20% |
|---|---|---:|---:|---:|---:|---:|---|
| Cancel | LGBM |33|.756481|.099098|.021032|.009652|179/288/470|
| Cancel | LGBM |45|.757576|.101035|.020961|.009317|180/294/464|
| Cancel | CatBoost |33|.778838|.142269|.028609|.077695|158/268/471|
| Cancel | CatBoost |45|.763942|.139231|.033974|.106725|151/255/458|
| Cancel | Mean |33|.800127|.145407|.021734|.037337|173/284/514|
| Cancel | Mean |45|.791454|.140423|.023088|.051880|160/284/507|
| M60 | LGBM |33|.709254|.334074|.084658|.017334|731/1303/2168|
| M60 | LGBM |45|.710277|.334418|.084624|.017298|728/1309/2157|
| M60 | CatBoost |33|.726233|.355479|.085184|.049423|703/1274/2205|
| M60 | CatBoost |45|.727178|.353089|.085304|.049553|693/1273/2165|
| M60 | Mean |33|.728057|.358216|.083189|.025404|731/1350/2212|
| M60 | Mean |45|.729819|.358428|.083114|.025163|729/1336/2200|

Daily capacities 2625,5215,20% (see original report for exact denominator); 59 days, 1124 cancel/5584 M60, zero unknown development outcomes. Paired descriptive 320-replicate day bootstrap: cancellation mean change minus current Brier +.001353636 [+.001077260,+.001628988], CatBoost +.005364765 [+.004487161,+.006271422]; LGBM -.000071453 [-.000178727,+.000007367]. Material60 mean -.000075147 [-.000303125,+.000141698]. Do not advance 45-feature model; higher Material60 AUC but fewer review-budget captures and uncertain Brier benefit; cancellation deteriorates. Keep previously identified 57/69 weather/network challengers, no promotion. Distinct next hypothesis: route-specific destination FAA retained advisory counts at origin T2 minus 30min, not actual arrival or active program validity, only six original source hubs; unsupported/empty/conflicting destinations unknown. Eight planned fits. customerReady=false.
