# Unified team — verified portable Material60 model handoff

**UTC:** 2026-12-27T00:32:26.258Z  
**Pacific:** Dec 26, 2026, 4:32:26 PM PST  
**Parent:** `5c5316f68b42e50b21a9efe9a37a01966b6eccb8`

## Actual result: reusable native model weights, full replay

[CI 52030409705](https://github.com/HKcode22/ReplitTranvr/actions/runs/52030409705), job 160875239867, exact source `2bb340854f65890f679bbc72e71024375e40fa37`, SUCCESS. [Artifact 17943793528](https://github.com/HKcode22/ReplitTranvr/actions/runs/52030409705/artifacts/17943793528) uploaded 2,577,838 bytes per job log; retention configured 30 days. Actual two full reproducibility refits on 104438 rows each:

| Learner | Fit seconds | Serialized model SHA256 |
|---|---:|---|
| LightGBM | 1.907616992 | e0f97ad5739417541427de4995010921283905ede0e27fd3cd889f1e3b2f04cd |
| CatBoost | 19.265474201 | f50c06367fabaede0ae8214a960345b7933574657a65a897dc8609c816bcc9c7 |

Pinned manifest SHA256: `fc92a326213de9b9166f684addd3b0edf2cc5e36b1ffd64936232264f5ac5f0e`.

All **51,878** exposed development probabilities for each learner and fixed ensemble replayed with **0.0 maximum absolute error** from serialized weights and train-only aggregate reference. Ensemble Brier .09499275351411009, 924 known M60 events captured in 5215 review positions, exact prior reproduction. Separate-process offline CLI passed and unknown critical category returned no estimate. This is a model-portability milestone, not improvement beyond earlier schedule-support result, not an independent live trial, and not a replacement for saved V2/V3. The successful job logs were directly inspected; this session did not separately download or hash the ZIP bytes.

## How the team can use it without repeating training

Download the research artifact from the above GitHub run while available; extract into a fresh research-only directory. Preserve the manifest hash above separately. Existing inference accepts only the exact nine anonymous schedule fields (carrier, origin, dest, route, month, dow, hour, hourbin, distancebin) and no personal or outcome fields. Native weights, frozen reference and manifest are required; do not put provider data or private records into the bundle. Use the same pinned Python research dependencies. Example, after verifying the extracted folder location and preparing an anonymous schedule-only JSON array:

```bash
PYTHONPATH=scripts python scripts/pilot_portable_material60.py score /path/to/extracted/portable-material60 fc92a326213de9b9166f684addd3b0edf2cc5e36b1ffd64936232264f5ac5f0e /path/to/anonymous-schedules.json
```

This returns historical research probabilities only, no provider calls or automatic action. Artifact expires under configured retention; team can retain the public-source-derived weights under applicable rights and organizational storage policy. Do not confuse the artifact ID or manifest hash with a verified external receipt or customer release.

## Scientific and delivery position

202 prior reported historical full fits + two verified reproducibility fits = 204 reported, four separate earlier calibrators. The current [corrected shared FAA/schedule 12-fit study](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408658) passed native feature/FAA preflight, source reconstruction in progress at last inspection. The two prior successful 24-fit studies and failures are [fully recorded](PILOT_REFERENCE_AND_PEER_WEATHER_24FIT_READBACK_2026_12_26.md). [Detailed P0 readiness](PILOT_UNIFIED_TEAM_MODEL_PROGRESS_AND_READINESS_2026_12_26.md) unchanged: no nine end-to-end acceptance gates certified. LIVE_CUSTOMER_HOLD. Science freeze Dec 27 18:00 PST, code/evidence freeze Dec 28 20:00 PST, hard delivery Dec 28 23:59 PST. No paid API or owner setup required, no private chat content, customer data, live activation, main or UV022 change.

New exact documentation CI pending.
