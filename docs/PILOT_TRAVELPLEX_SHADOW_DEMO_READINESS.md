# TravelPlex pilot — research-demo readiness versus customer deployment

**Pilot 5B; updated December 21, 2026.** This page is a reproducible internal engineering walkthrough, not a copy of private partner meeting notes and not a commercial acceptance certificate. It uses only synthetic itineraries and examples. No customer names, private contacts, PNRs or operational partner commitments are included.

## The actual product journey

1. **Collect a schedule in the private operator intake** (demo uses fictional .eml examples). A real customer email feed is **not connected**.
2. **Predict disruption** using the existing genuine archived LightGBM v2/v3 trained probability heads or the older static BTS research model. The website's currently registered historical preview does **not** assert qualified live T−2h features.
3. **Prioritize an advisor's work:** watch / act decisions come from currently manually selected thresholds, not a learned TravelPlex-specific intervention strategy. The [separate offline threshold audit](PILOT_ADVISOR_THRESHOLD_AUDIT.md) makes missing scores UNSCORED and counts false warnings when independent prediction/outcome rows become available.
4. **Compare review urgency and itinerary impact** using [five fictional decision cases](../server/demo/decision-lab.mjs). A higher disruption probability does not automatically mean that case has the most useful available intervention.
5. **Check ticket, waiver, fare, seat and client-policy applicability:** the private [rules engine](../server/booking/rules-routes.mjs) always presents actual consumer-facing results as `agent_must_verify` until independently sourced and reviewed. The local demonstration never books or messages a traveler.
6. **Keep existing monitoring in place** whenever evidence, action window or review capacity is insufficient. Do not falsely claim victory over an incumbent status feed without paired real-world timestamps.

## One command for the combined offline demonstration

From the correct `pilot` checkout, the existing command:

```bash
npm run sunday:selftest
```

verifies local registered historical model preview, synthetic email booking intake/deduplication, pages, feature evidence, and now **five fictional advisor triage cases plus a real execution of the synthetic private rules-engine check**. It starts/stops only a server process it owns when port 8800 is free. A separate already-running verified pilot is preserved. The dedicated [GitHub preview smoke workflow](../.github/workflows/pilot-preview-smoke.yml) performs this test with real registered historical model weights in CI.

Expected report `travelplexShadow.status=PASS_SYNTHETIC_HUMAN_ADVISOR_WORKFLOW_ONLY`; `customerReady=false`. The private ticket examples are fictional/expired, not currently valid fare or waiver eligibility.

## What is empirically complete and what remains

| Capability | What the code/tests can actually prove | What remains for genuine customer trial |
|---|---|---|
| Registered historical model and anonymous preview | Public BTS historical scoring parity and HTTP preview against saved registered artifact | Verified prediction-time live schedule and source/feature eligibility |
| Flight priorization | Five fictional cases and advisor handoffs safely select review, recovery, verification | Measured per-advisor actual workload, cost of false alarms, prospective lead-time |
| Rules and ticket options | Synthetic prior waiver/ticket parsing and explicit human verification | Current airline waiver/ticket/fare/seat policies, authorized GDS access, client policy source |
| Partner itinerary intake | Synthetic email import, deduplication, temporary private index | Actual approved format and privacy/hosting/consent conditions |
| Partner comparison | Mock cases clarify what would be compared | Simultaneous observations versus current monitoring provider and advisor timestamps |
| Real customer alerts | No live paid feed, real outbound emails or ticket changes authorized in this test | Approved provider rights, live scope, operational monitoring and partner signoff |

**Working demo ≠ deployed customer system.** This report is a learner-friendly navigation point into actual code, CI and finite completed checks, not an arbitrary additional approval gate.

Read [Pilot 5B](../governance/5B.md), [real model features](PILOT_ALL_163_SAVED_FEATURES.md), [model training handbook](PILOT_ML_DATA_TRAINING_HANDBOOK.md), [genuine seven-day current data experiment](PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md) and [timestamped checkpoints](../checkpoints/README.md).


## Verified GitHub CI for the real registered model and five-case synthetic TravelPlex workflow

[Complete **actual** registered historical pilot preview #50775331026](https://github.com/HKcode22/ReplitTranvr/actions/runs/50775331026) **SUCCESS**, exact commit `125396f2d502b7f12137b9a16ad77248f5c389ad`, job 156687914886. The workflow downloaded original registered historical research model artifact from training run **#50011607358**, launched the actual localhost Node preview on 8799 and 8800, passed HTTP/health/model checks and ran the verified `sunday:selftest`. Actual logs contained `PASS_SYNTHETIC_HUMAN_ADVISOR_WORKFLOW_ONLY` for **5 fictional cases**, **1 case selected for advisor review**, and **3 synthetic ticket option rules checks**, each still `agent_must_verify`. The partner demo explicitly reported `realPartnerConsentOrDataConnected:false`, `incumbentStatusFeedCompared:false` and `customerReady:false`. This is **demo engineering verification, NOT original live TravelPlex production acceptance**.


**Important genuine ML comparison:** [Source-backed original 16-fit LightGBM research report](PILOT_FIRST_REAL_26_SOURCE_LIGHTGBM_RESULTS.md) contains the first real cancellation/material60 outcome-and-feature grade. Even though the complete code and original-source CI passed, T−6 material ROC AUC was only 0.518 and cancellation 0.503. This should not be presented as a proven useful travel advisor score. The synthetic demonstration passes, but genuinely useful prospective customer warnings remain open.

## New exact-commit downloadable TravelPlex proof — current Pilot branch

The existing real registered-model GitHub [preview smoke workflow](../.github/workflows/pilot-preview-smoke.yml) now captures two actual **JSON files** from the live localhost 8800 process into a downloadable GitHub Actions artifact (30-day retention). The original previously verified historical model **50011607358** and five-case private synthetic TravelPlex advisor workflow are unchanged, but the current-source acceptance readback now checks historical-only score mode, synthetic itinerary intake (two fictional itineraries, three legs), all five synthetic advisor decisions, zero connected real partner data and no airline changes or traveler messages. This is an actual executable user-visible proof receipt, not just a status assertion in Markdown.

**CI pending for the new exact branch head.** Do not confuse this with production or verified 2h live signals; it demonstrates the *safe* agency-facing functionality we can show while research models improve and real data permissions remain independent.


## Current Pilot HEAD synthetic TravelPlex demonstration — ACTUAL saved-model CI PASSED

[Exact current version registered static BTS model preview and safe TravelPlex walkthrough CI #50803062027](https://github.com/HKcode22/ReplitTranvr/actions/runs/50803062027) **SUCCESS**; downloaded both actual original JSON [artifact #17438563173](https://github.com/HKcode22/ReplitTranvr/actions/runs/50803062027/artifacts/17438563173). The model health readback explicitly reports historical-only, no live provider, model run #50011607358. The other receipt records **2 synthetic itineraries/3 flight legs**, deduplication, **5 fictional advisor triage cases**, one selected, 3 independent synthetic ticket-rule checks, every fare/seat/waiver requiring human confirmation. No real email, Traveler PNR, Trip/TravelPlex production approval, live flight model, or outgoing booking. This is concrete partner demo engineering evidence, not customer-ready real flight service.
