# Pilot weather-source integrity — equal-time METAR conflicts and partial source failure

**Engineering date:** 2026-12-23T06:04:51.947Z UTC (Tuesday, December 22, 2026 at 10:04:51 PM PST); parent code SHA `b187993cdddec61b4861160c296faa667ca732ab`.

## Confirmed code defects

AviationWeather METAR reports were previously selected by the latest `obsTime`, but if **two reports had the same newest observation timestamp and different decoded flight-category or weather-hazard flags**, the function returned the first input. Permuting provider response rows could therefore change the saved research feature vector, despite no evidence selecting one report.

The independent weather request families were fetched together, but successful TAF results could be discarded if METAR returned a JSON error object instead of an array: iterating that object threw, the live cycle caught the exception and treated all weather as absent. Weather report failures could also expose missing `wxo_ts=0` as a seemingly observed clear-weather flag because the original combined peer encoder maps absent flags to numeric zero.

## Actual engineering change

- `metarAt` chooses the latest eligible observation at/before the prediction instant within 3h, then compares **all** same-instant decoded model-relevant values. A tie with different categorical or hazard values returns `known=false, sourceConflict=true`, not an arbitrarily selected report. Identical duplicate reports and genuinely newer observation timestamps remain usable.
- `fetchWeather` only iterates valid JSON arrays; it preserves successful METAR or TAF independently and only accepts records for the station queried. Malformed/failed other-family responses become missing, not an exception erasing good data.
- `buildInput` keeps a missing or conflicting weather report's raw flags **null** rather than fabricating `ts=0,fz=0,windy=0,tts=0,tifr=0` as observed; the original existing saved team model encoder remains unchanged, so its numerical defaults may still equal zero. The separate structural feature-default auditor can now distinguish the unobserved/null source from a genuinely witnessed zero. Missing-weather category remains `UNKNOWN`.
- Three synthetic offline tests exercise contradictory station weather in both provider orders, duplicate/stale/future METARs, independent TAF survival on malformed METAR JSON and unknown feature flag preservation.

**What this does not prove:** Actual received-before-T−2 weather, provider station issuance, FAA/TAF rights, operating aircraft receipts, independent predictive uplift or customer release. User data and provider API budgets were not accessed; no model was fitted or promoted.

## CI failures reconciled instead of hidden

| Historical run | Real failure | Repaired evidence |
|---|---|---|
| [#51257270269](https://github.com/HKcode22/ReplitTranvr/actions/runs/51257270269) offline; [#51257270353](https://github.com/HKcode22/ReplitTranvr/actions/runs/51257270353) team | One old synthetic as-of test expected a different operating flight number to establish the target's flight-number historical support. | Reconciled scientifically invalid expectation, without weakening production predicate: [offline #51257423601](https://github.com/HKcode22/ReplitTranvr/actions/runs/51257423601) 528/0, [team #51257423572](https://github.com/HKcode22/ReplitTranvr/actions/runs/51257423572) 79/0. |
| [#51259306753](https://github.com/HKcode22/ReplitTranvr/actions/runs/51259306753) offline | All 530 Node tests passed; a newly authored progress report omitted required checkpoint heading(s). | [#51259438671](https://github.com/HKcode22/ReplitTranvr/actions/runs/51259438671), 530/0 + checkpoint verification; same production source change had [team #51259306771](https://github.com/HKcode22/ReplitTranvr/actions/runs/51259306771) 81/0. |
| [#51242130269](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242130269) 21-month recency research | Historical research CI failed; original failure is preserved in Actions and must not be erased. | Later separate exact-source run [#51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) SUCCESS with independently audited aggregate; no claim the failed run itself succeeded. |

Current parent HEAD `b187993cdddec61b4861160c296faa667ca732ab` [offline #51259438671](https://github.com/HKcode22/ReplitTranvr/actions/runs/51259438671) SUCCESS 530/0. Original source-backed 64-fit [#51077165484](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165484) and recency [#51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) SUCCESS. New source fix's CI cannot be claimed until its exact-head run completes.

## Honest science status

Research inputs still use historical source-issued-time proxies; different historical data-missingness now stays visible in model diagnostics instead of being masked by apparently benign weather zeros. Because this patch does not retrain or grade fresh independent flights, **no Brier/AUC/AP or advisor capture improvement can be claimed**. `customerReady=false`. Never tune the already-exposed Apr 6–7 2026 study.
