# Friday December 25 TravelPlex pilot — SINGLE CLOSEOUT / SHIP BOARD

## Actual IEM/NWS four-service source clock and deadline repair — 2026-12-23T08:57:17.600Z UTC

Discovered that the combined-team original IEM point adapter had four **serial unbounded HTTP/JSON** calls and recorded its initial request time as the finished source receipt. This could hang the monitoring cycle and make a later response falsely appear already received at earlier T2/T6 cutoff. Fixed `server/live/nws.mjs` with one 9-second whole-point deadline across four concurrent independently retainable source families, AbortSignal/race for hung HTTP/body, actual completed-response receiver timestamp and refusal of after-cutoff sources. Updated `server/live/feed.mjs` receiver-clock injection, added four synthetic tests; **new exact-head CI and renewed current-HEAD TravelPlex synthetic demo PENDING**. No original durable/source rights proof, model accuracy gain or customer authorization. `customerReady=false` and live customer HOLD unchanged.

## Friday delivery package actual CI PROVEN — December 23 UTC

**Synthetic-only SHIP P0 CLOSED.** Git source `387753cdab0ab7b98a7ecf35c15c72804342c58c`: [real registered historical BTS local HTTP + five fictional TravelPlex cases CI #51285712796](https://github.com/HKcode22/ReplitTranvr/actions/runs/51285712796) **SUCCESS**, seven package integrity/PII/human-only tamper tests, and exact-head [full offline CI #51285713000](https://github.com/HKcode22/ReplitTranvr/actions/runs/51285713000) **SUCCESS 621/0**. **Original downloadable [artifact #17642451463](https://github.com/HKcode22/ReplitTranvr/actions/runs/51285712796/artifacts/17642451463)** independently downloaded and inspected: ZIP SHA256 `af8e8cd3d80132e231a5f85bf924a34ef6e851e10f0194fa34cfa8c61b2fa912`; actual contained exact-SHA `TravelPlex-Friday-verified-status.json`, `TravelPlex-Friday-handoff.md`, local registered preview and synthetic advisor JSON. Verified 2 fictional itineraries, 3 legs, 5 advisor cases, one selected, 3 ticket-rule options, **zero customer messages/tickets**, `customerReady:false`, `VERIFIED_SYNTHETIC_DEMO_ONLY`. This is a finished internally downloadable research-demo packet, **not evidence that it was sent to or accepted by TravelPlex**.

**Do not redo these verified steps**. Only real remaining external source rights/original flight-specific as-of receipt+durable, opt-in, privacy, human operational access, prospective model benefit and partner confirmation can upgrade from customer-live HOLD. Strict Friday Dec25 11:59PM California deadline remains; hand off the honest packet if those approvals cannot be proven.

**Hard handoff:** **Friday 2026-12-25 11:59 PM America/Los_Angeles (PST)** (2026-12-26 07:59 UTC). **Owner priority:** finish valuable deliverable work, not create another prolonged audit project. Read with [AGENTS.md](../AGENTS.md) and [current evidence](../checkpoints-progress/LATEST_PILOT_HANDOFF.md). This board **supersedes earlier December 22–24 exploratory milestones** without deleting historical work.

## What is DONE and must not be repeated

| Item | Exact evidence / frozen decision | Scope |
|---|---|---|
| Historical data and model training | Actual original 34-month BTS 20,002,715 scanned; 21-month four real LightGBM fits [#51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816), independent artifact audit [#51275632303](https://github.com/HKcode22/ReplitTranvr/actions/runs/51275632303) | Done research; not flight-time live source |
| Model comparisons | Frozen 23-feature original vs 34 lagged challenger; negative 34 results, 90/180-day recency mixed/negative; model review utility [#51277721244](https://github.com/HKcode22/ReplitTranvr/actions/runs/51277721244) and calibration drift [#51279819403](https://github.com/HKcode22/ReplitTranvr/actions/runs/51279819403) | No exposed Q2 retuning; no new model promotion |
| Real public weather feasibility | One current NOAA six-station source, true receiver ages [#51281487249](https://github.com/HKcode22/ReplitTranvr/actions/runs/51281487249) and [#51283864709](https://github.com/HKcode22/ReplitTranvr/actions/runs/51283864709) | Done one snapshot, NOT flight-linked historical T−2/T−6 |
| Saved team contributions | Mahid v1/v2/v3 saved heads and feature metadata; Almurtada itinerary/rules; actual same-booking synthetic integration [#51283177077](https://github.com/HKcode22/ReplitTranvr/actions/runs/51283177077) 105/0 | Preserve all source/model artifacts |
| Source-safety coding | Latest METAR/TAF, board receipt, source statuses and as-of repairs [#51283177048](https://github.com/HKcode22/ReplitTranvr/actions/runs/51283177048) 614/0; [latest offline #51284049302](https://github.com/HKcode22/ReplitTranvr/actions/runs/51284049302) 614/0 | Reopen only actual reproducer |
| Preservation/checkpoints | 386 indexed original progress records before this Friday-plan commit; preserved SHA mover and reviewer proof, old failures retained | No duplicated organization project |

## Exactly what REMAINS before Friday

| Priority | Closure and success evidence | Current decision |
|---|---|---|
| **SHIP P0** | Actual saved historical model HTTP preview + fictional email import/dedupe + five advisor cases + human-only ticket rules + concise reproducible artifact, original exact pilot SHA | **CLOSED — verified #51285712796** in new `scripts/pilot-travelplex-delivery-package.mjs` and existing preview CI; must run exact-head |
| **SHIP P0** | One concise customer-readable packet: what it does, what it does not, sample workflow and result, decision/risks, support and demo instructions, sources/accuracy/limitations and zero false claims | **THIS board + CI artifact**, no new slide deck unless genuinely needed |
| **SCIENCE P0** | Preserve current real BTS baseline, decide one well-supported *new* source-feature or prospective-target experiment only if original before-cutoff source and a fresh cohort already exist. Otherwise record data gap, freeze model | **NO proven new independent live model lift** |
| **DATA P0** | Lawful original airline schedule/version, operator identity, assigned tail, FAA and TAF issue/receipt/durable clocks with reliable flight-level T−2/T−6 availability | **NOT VERIFIED**; public six-airport single snapshot insufficient |
| **PARTNER P0** | TravelPlex representative authorization, 4–5 traveler opt-in/privacy, approved provider/commercial rights, current human rules/waiver/seat, hosting and no outbound action without approval | **NOT VERIFIED / OWNER-PARTNER EXTERNAL** |
| **RELEASE P0** | If all real live/customer gates genuinely supported, human GO decision after verified evidence. Otherwise a signed-off *research/demo-only* HOLD package by deadline | **DEFAULT HOLD for customer-live; demo can ship** |

## Non-negotiable working schedule (PST; deadline does not move)

**Wednesday December 23:** get real locally run saved-model/synthetic advisor proof working at latest HEAD. Generate downloadable *single* partner artifact; isolate and repair actual failures. Do not rerun verified 21/34-month BTS training, prior Q2 comparisons or public six-hub source experiments.  
**Thursday December 24, 6:00 PM:** scientific model/source experiment freeze. Choose best verified, correctly labeled model/feature composition. If data lacking for qualified real T−2/T−6 forecasts, **stop promising** that capability; keep safe retrospective predictor in demo.  
**Friday December 25, 8:00 PM:** code freeze, exact-head CI, download/verify partner artifact, customer-facing walk-through, no unapproved customer send/booking.  
**Friday December 25, 11:59 PM:** final reproducible deliverable and blunt go/no-go record. Deadline is a **delivery constraint**, never a license, test waiver or claim of customer acceptance. The date is Christmas Day, so owner and partner may be unavailable: surface external permissions immediately, not at the last minute.

## Stop-and-escalate in one paragraph

Stop **affected** unsafe paid, rights, privacy, retention, live customer, irreversible/production or contaminated test activity immediately; document evidence. For ordinary code failures, fix autonomously and retest; after two unsuccessful repairs for same root cause switch approach, after three controlled non-improving trials stop that hypothesis. Escalate only an owner/partner-controlled decision, with one exact requested approval, safe alternative and GitHub proof. Continue other safe work until deadline. No new project-wide blocking gate; no cosmetic work.

**Ship modes:** `VERIFIED_SYNTHETIC_DEMO_ONLY` (a real deliverable, NOT customer live); `CUSTOMER_SHADOW_GO` only after explicit external permissions, exact cutoffs and human-only operation; otherwise `LIVE_CUSTOMER_HOLD`. Customer-facing emails, paid data, actual PNR and real rebooking are not authorized by this plan. No hidden work in background. `customerReady=false` until independently true.
