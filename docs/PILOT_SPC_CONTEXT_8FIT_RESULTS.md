# Pilot SPC context — eight actual matched fits, destination coverage HOLD

December 25 Pacific. [Run 51753433579](https://github.com/HKcode22/ReplitTranvr/actions/runs/51753433579), head `ae7861919a3f9339bac7176c9a10347bbd608bca`, job 159991408220. [Artifact 17836487723](https://github.com/HKcode22/ReplitTranvr/actions/runs/51753433579/artifacts/17836487723), 173138 ZIP bytes, independently downloaded SHA-256 `f429e23ac23f03199c85047d30c7e5c3d797539c79ca33bd07b809546b61d886` matched GitHub. Independently compared prior original archive 17832680408 manifest and all six original payload SHA values against the new source audit, all match. No additional SPC requests; source clocks are historical proxies only.

Same corrected vector and original origin SPC vector; 104438 train, 26126 January calibration, 51878 exposed February–March development known rows per model, two concurrent target workers. 127.055573385 summed model-fitting seconds, fit/evaluation wall 72.482927002 seconds. Eight real fits: four comparator refits plus four peer challenger fits, not twelve. Destination candidate never fit; coverage predeclared >=100 per role, actual train/cal/dev 898/46/309. Origin support 9120/327/3111; peer support 33010/2213/11187. No source absence imputed as clear weather. Original cohort SHA 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac; corrected vector 3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec; origin SPC vector 8f02ae91046db92f07642b9fe1645ccc1d1ae51f9550da7df2bc051bf9dda288; context vector 50db091075a72194ef7be41e65ba74e57a98a12e9f34bb39973967331f490352.

| Target | Model | Seconds | AUC | AP | Brier | ECE | Captures at 5215 reviews |
|---|---|---:|---:|---:|---:|---:|---:|
| Cancellation | LightGBM origin 36 | 2.938 | .765230 | .114592 | .020633 | .009156 | 327 |
| Cancellation | LightGBM peer 39 | 3.197 | .764199 | .116184 | .020720 | .009043 | 317 |
| Cancellation | CatBoost origin 36 | 29.771 | .778750 | .153418 | .031547 | .096404 | 288 |
| Cancellation | CatBoost peer 39 | 29.597 | .778758 | .147294 | .034869 | .108078 | 293 |
| Cancellation | Fixed mean origin | — | .801089 | .159660 | .022095 | .045714 | 325 |
| Cancellation | Fixed mean peer | — | .800583 | .155876 | .022989 | .052064 | 321 |
| Material60 | LightGBM origin 36 | 2.942 | .709597 | .335326 | .084696 | .018579 | 1300 |
| Material60 | LightGBM peer 39 | 3.219 | .709630 | .336322 | .084557 | .017501 | 1285 |
| Material60 | CatBoost origin 36 | 27.378 | .726875 | .360161 | .084741 | .047878 | 1301 |
| Material60 | CatBoost peer 39 | 28.013 | .728138 | .357310 | .086357 | .060091 | 1285 |
| Material60 | Fixed mean origin | — | .730172 | .361837 | .082913 | .024056 | 1347 |
| Material60 | Fixed mean peer | — | .729955 | .359330 | .083420 | .029802 | 1323 |

Cancellation paired mean Brier difference +.000894166 (descriptive 95% day bootstrap [.000505628,.001327862]); Material60 +.000506659 ([.000283788,.000752652]). 59 day blocks, 320 replicates; neither is prospective. At fixed 5215 slots cancellation false reviews 4890→4894, missed 799→803; Material60 false reviews 3868→3892, missed 4237→4261. Mixed individual learners, both ensembles deteriorated. Close this peer-context experiment; no repeat or promotion, destination needs genuinely different source coverage, not reduced admission floor. Model hashes runner-only, no independently retained weights; original reports, receipts and subgroup data in artifact until 2027-01-24. No Q2 outcome selection, no independent holdout, no commercial/live qualification, no customer access.
