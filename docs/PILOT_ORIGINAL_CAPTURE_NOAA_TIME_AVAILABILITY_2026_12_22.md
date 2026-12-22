# Pilot — original capture-time NOAA source availability audit (December 22, 2026)

## Real bug addressed

The existing prospective manual-schedule/NOAA audit correctly answers **what archived original public NOAA weather bodies could be reviewed at the current audit clock**. However it previously offered no separate denominator for **what was actually durably available at the operator's original T−6 or T−2 schedule-entry moment**. A NOAA original fetched and fsynced seconds after the schedule entry would be counted in a later current-time review, risking a misleading impression that the original input was available at the old horizon.

This addition keeps the existing current-time review unchanged and adds **`originalCaptureHorizonEvidence`** to [`auditNoaaManualJournal`](../scripts/review-noaa-shadow-journal.mjs), using the same SHA-verified original NOAA body and source-issue/durable chronology checks. Each manually entered anonymous schedule version can have separate T−24, T−6, T−2 and T−90 captures. For the *same* version/horizon, the earliest entry wins, so later source acquisition cannot rewrite older missingness. Any future-dated entry relative to audit is excluded; a capture in two overlapping ±15-minute T−2/T−90 bands is explicitly ambiguous rather than counted twice. Prior departed flights may remain in historical original-capture feasibility counts, separately from the current-flight review.

## Deterministic regression

- Manual schedule entered `2026-12-19T23:59:50Z`; NOAA original fetch completes `23:59:59.300Z` and durable readback is `23:59:59.700Z`. At the **00:00 audit clock** the existing review reports one TAF and one METAR source-clock candidate. At **original 23:59:50 capture**, both must be **0**. This is an availability-leakage prevention result, not an improvement in predictive Brier or advisor detection.
- The same schedule may be recorded again at `2026-12-20T03:59:50Z` (T−2). It must retain **both** original T−6 and T−2 captures. The original T−6 NOAA availability stays 0, while the later T−2 TAF can be 1 and the stale METAR stays 0.
- A duplicate later T−6 entry after source arrival must **not** replace the earliest unavailable T−6 entry. Future-dated entries and ambiguous overlapping horizons do not inflate captured-window denominators.

These are **source-free synthetic clock fixtures**, not genuinely observed partner flights or newly fetched weather. They are tested in [`tests/noaa-shadow-journal.test.mjs`](../tests/noaa-shadow-journal.test.mjs). Independent exact-head GitHub CI must pass before considering the engineering change verified.

## Actual original public NOAA CI and source receipt — verified

**Engineering and source checks completed after this code change.** Exact-head [offline GitHub Actions #51071885167](https://github.com/HKcode22/ReplitTranvr/actions/runs/51071885167), job **157694315550**, **SUCCESS**: 498 Node tests, 0 failures; teammate, 314 original checkpoint and source-history preservation checks passed. Exact-code [public NOAA source #51071885211](https://github.com/HKcode22/ReplitTranvr/actions/runs/51071885211), job **157694315661**, **SUCCESS**: 30 source/TAF/NOAA Node tests, 7 source-free Python tests, actual bounded NOAA original acquisition, original readback and source-only synthetic horizon census passed.

The genuine 2026-12-22 NOAA source manifest and originals were downloaded as Actions artifact **#17551283933** (archive SHA256 `7980fb34ebbd0d7db4f3fd4e5c2dca30c845f42bdd6e85d1c45829baa5d900c2`). Independent raw-body hash and all **4 Python-serialized per-row SHA-256 fingerprints matched**. This is real originally fetched **public weather data**, not original airline-operated flight schedules.

| Original public product | Local fetching (UTC) | Durable readback (UTC) | Original body SHA-256 | Authentic station rows |
|---|---|---|---|---:|
| NOAA AWC issued TAF | 13:39:53.760 → 13:39:53.913 | 13:39:54.093 | `997c77841f9882b61d1f7cd74ba2e9dacc53f2f41567ec90446ccfca67185068` | 2 (KSTL, KBOS) |
| NOAA AWC METAR | 13:39:53.914 → 13:39:54.091 | 13:39:54.093 | `2f720746ee74202181a2fb22c95c7792f5c0fd2023d1620bd7bd959674df18d3` | 2 (KBOS, KSTL) |

The archived TAF issue fields reported KSTL **11:32:00Z** and KBOS **11:20:00Z**, while the METAR observation clocks reported KBOS **12:54:00Z** and KSTL **12:51:00Z**. These are the *provider's parsed time fields*, **not independently authenticated real airline receipt**.

The source-only research census evaluated two **fictional schedules** over four horizons each: **8/8** whole-product time candidates, **8/8** bounded decoded TAF segments, **8/8** recent METAR time candidates. Its model feature qualification remains **0**, real flights **0**, customer-ready **FALSE**. Those 8 inputs are *synthetic hypothetical departure probes*, NOT 8 real forecast cases or new model accuracy observations. Crucially the latest engineering also refuses to backdate these actually captured originals to any manual schedule recorded earlier than the true durable time.

## Why this matters for TravelPlex and next source work

No later weather receipt can be used to justify an earlier flight-risk prediction. The actual NOAA original captured once has real local fetch and fsync clocks, but an manually entered schedule is **not independently airline-issued**, weather payload issue/rights are not independently authenticated, and real customer T−2/T−6 classification still requires matched lawful schedule identity/version, feature source and genuine later flight labels. This new metric **does not train models, improve accuracy, issue alerts, obtain rights, establish operating-tail assignment or approve customers**. It is designed to protect future real-time model validation from accidental information leakage.

## Exact new-code original NOAA verification — completed and inspected

The real original-source row-hash patch is **VERIFIED**, not merely authored: code SHA `390ee48ebb66d006b56dfc4ce5c541cc9df6c368`, [GitHub offline #51072572184](https://github.com/HKcode22/ReplitTranvr/actions/runs/51072572184) **SUCCESS**, job 157696668264, **501 Node tests passed / 0 failed**, preservation/checkpoint checks pass. [Real NOAA source #51072572151](https://github.com/HKcode22/ReplitTranvr/actions/runs/51072572151) **SUCCESS**, job 157696668955, **33 NOAA/TAF Node tests / 0 failed** plus Python source checks and real two-station original acquisition. Original research-only artifact **#17553975024** downloaded (archive SHA256 `b5ec833af5a151127efa8fac622524ca79c1502c4d5a4ea6f9fdf36e6f82dbe7`) and independently inspected.

| Original newly captured product | Real fetched start UTC | Durable original UTC | Original bytes SHA-256 | Independently rechecked |
|---|---|---|---|---|
| TAF (KSTL, KBOS, 2 originals) | 2026-12-22 13:43:09.391Z | 13:43:09.582Z | `6b82fe29a14217ea644ad00cfdf48ed23cd77f58ede779d8e627df57fd5a3c3f` | Original body and **2/2** row digests match |
| METAR (KSTL, KBOS, 2 originals) | 2026-12-22 13:43:09.495Z | 13:43:09.583Z | `2f720746ee74202181a2fb22c95c7792f5c0fd2023d1620bd7bd959674df18d3` | Original body and **2/2** row digests match |

Genuine source-only CI reports **8/8** fictional four-horizon × two-station whole-TAF, decoded TAF segment and current METAR time candidates. These are **not actual flights**; verified real flight schedule/tail/rights, model-qualified observations, future outcome labels, traveler opt-in and product benefit all remain **zero or unavailable**. The important achieved outcome is that the independent JS review now refuses a forged per-row digest even if the full original HTTP body still hashes correctly, and no future original NOAA receipt can backdate a prior schedule entry.

## December 22: additionally verify each original NOAA row digest before time-window selection

A second original-source data-quality gap was identified during review: the JavaScript source-audit path checked the SHA-256 of the entire NOAA original HTTP body but accepted the separate **declared per-row** `originalRowSha256` fingerprint without recomputing it. Because those declared row hashes influence the newest-row tie/conflict detection, a modified manifest could potentially change which forecast was selected despite unchanged original bytes.

The audit now independently recomputes the Python source producer's sorted-key, compact UTF-8 JSON row SHA-256 for every original source row and refuses mismatches **before** source selection. The source producer itself already rechecks these digests, so the change makes the independent JavaScript auditor enforce the same original-to-derived contract. If ambiguous numeric JSON canonicalization is encountered, refuse qualification rather than silently accept an unverifiable digest. Source-only tests explicitly reject (a) a changed manifest row digest despite untouched original bytes and (b) changed original weather content plus a correspondingly updated top-level body SHA but stale row fingerprint.

**Cross-language original proof before code change:** the genuine current KSTL/KBOS original NOAA ZIP artifact #17551283933 was read locally, and an independent Node sorted-key JSON digest reproduced **all 4/4 Python-producer original per-row hashes** on the actual public provider rows. Re-run the actual NOAA source Actions on new exact code before calling this protection verified. This is source integrity, **not** a newly trained aviation model or proof of commercial flight scheduling.

