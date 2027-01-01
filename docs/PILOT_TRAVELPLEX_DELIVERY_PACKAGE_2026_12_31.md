# TravelPlex delivery package — L0 demonstration and L1 shadow commissioning (pilot only)

**Written Dec 31, 2026 PST. Pilot branch only.** This page consolidates what can be handed to TravelPlex on Jan 5 2027 and what the owner must do. It adds no new gate, approval or plan; [EXECUTION_PLAN.md](../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md) stays the single schedule. Every claim below is limited to synthetic or historical evidence. `customerReady=false`; no live prediction accuracy is claimed.

## 1. What TravelPlex asked for (Dec 15 call) and where each item stands

| TravelPlex need | What exists and was verified | What is still missing |
|---|---|---|
| Warn earlier than their 2-hour FlightAware/Power Automate window | Historical T-24/T-6/T-2 research heads; X3 paired-notice audit software | Real paired timestamps from authorized cases |
| Per-flight, per-time, per-traveler rules | Rules engine (waiver match, ticket stock, codeshare/partner, corporate negotiated fare handling) | Real rule inputs verified by an advisor |
| Waiver codes change the options | Waiver matcher refuses to claim coverage unless every condition is known | Real airline waiver pages per event |
| Other-airline option = new ticket; same-airline change may cost a fare difference | Option checks flag same-ticket versus new-ticket; advisor must verify | Real fare and ticket facts from Travelport/Sabre |
| Corporate travel policy | Corporate-policy checks in the rules engine | A real client policy |
| Concur touchless bookings | X5 synthetic touchless intake contract (mandatory human review) | A real Concur sample from TravelPlex |
| Start with 4-5 travelers | First shadow acceptance protocol: [PILOT_TRAVELPLEX_FIRST_SHADOW_ACCEPTANCE.md](PILOT_TRAVELPLEX_FIRST_SHADOW_ACCEPTANCE.md) | Written authorization |

## 2. L0 demonstration: verified end to end

Local full run of `npm run sunday:selftest` on the pilot head (Dec 31 2026 PST) returned `PILOT_SUNDAY_SELFTEST_PASS`, `travelplexShadow.status=PASS_SYNTHETIC_HUMAN_ADVISOR_WORKFLOW_ONLY`, five fictional triage cases, three advisor rules options checked, every ticket/waiver/fare/seat result requiring human verification, no traveler message or airline change sent, `customerReady=false`.

### Replit shell commands (owner; run in the pilot workspace only)

```bash
git fetch origin pilot && git checkout pilot && git pull --ff-only origin pilot
npm test
npm run sunday:selftest
npm run demo:public
```

Keep `npm run demo:public` running in its own shell; it serves the anonymous historical demo on port 8800. In a second shell:

```bash
npm run preview:check
npm run sunday:check
```

Do not start a second server on the same port; do not touch UV022 or main.

### Suggested 10-minute walkthrough for John Heimburger

1. Show the anonymous historical preview and state plainly that it is history, not a live forecast.
2. Paste a fictional itinerary email into the private intake and show de-duplication.
3. Show the five fictional triage cases: which flight an advisor should review first and why.
4. Run the rules check on a fictional ticket: show the waiver match, the same-ticket versus new-ticket warning and the policy flag. Point out that every result says "agent must verify".
5. Close with the limits: no live data, no booking, no customer message, no accuracy claim.

## 3. L1 shadow: what must exist before any real traveler data enters

All of these are owner or partner actions; the engineering side cannot create them:

1. Written TravelPlex authorization for a human-only shadow of 4-5 travelers: data scope, retention period, who may see predictions, and who may stop the trial.
2. One approved real itinerary delivered through a private channel (never committed to the repo, never shown in a public demo).
3. For that itinerary, the advisor's own verified facts from Travelport or Sabre: ticket status, fare rule, waiver, policy.
4. A lawful live source path with recorded receive times (the feed's `LIVE_*` switches are default off; see [LIVE_EXPERIMENT_RUNBOOK.md](LIVE_EXPERIMENT_RUNBOOK.md)). Without it the product stays at L0 and shows no predictive probability.
5. Decision on `LIVE_FAA_UNSIGNED_FEA` (default off): FAA posted an unsigned FEA advisory on Dec 31 that made the live feed refuse every flight. It changes the live runtime the teammate experiment uses, so coordinate with Mahid first and do not restart or extend his run.

### Stop conditions for the shadow (from the acceptance protocol)

Stop and revert to L0 if any of these occur: a source receipt is missing or late, an itinerary cannot be matched to an exact operating leg, a prediction would be shown without its forecast timestamp, or any outbound message or booking action is attempted.

## 4. What is not claimed

- No prospective accuracy, calibration or earlier-than-FlightAware result exists yet.
- The official V3.1 shadow model is unchanged; research candidates (CatBoost, X2 calibration, X6 ranking, X7 balanced-mask, X8 package) are exposed-historical research only.
- No Travelport, Sabre or Concur connection exists; only synthetic intake and rules tests.

## 5. Model prototypes available for a technical review

| Prototype | Status | Evidence |
|---|---|---|
| Official V3.1 nine-head shadow model | Incumbent, unchanged | Exact-head offline and shadow-readiness CI |
| CatBoost dropout and peer specialists | Research candidate | E06/E07/E09 verified; X2 calibration verified |
| X8 native package (4 weights, 48 synthetic pairs, 0 incoherent) | Internal prototype | Run 53088319086 |
| X6 ranking, X7 balanced-mask | Training at time of writing | Independent readback workflow prepared |
