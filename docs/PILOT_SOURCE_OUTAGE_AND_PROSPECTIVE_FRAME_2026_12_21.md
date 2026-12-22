# Original public-source outage result and bias-resistant prospective enrollment

**December 21 Pacific / December 22 UTC · pilot-only research, no paid live operation.**

## What the completed original experiment actually found

[Exact original-source CI #50967881391 (PASS)](https://github.com/HKcode22/ReplitTranvr/actions/runs/50967881391), original job **157345847031**, and [immutable 30-day aggregate result artifact #17510439469](https://github.com/HKcode22/ReplitTranvr/actions/runs/50967881391/artifacts/17510439469). The job repeated the prior 14 CatBoost fits on the same actual 80,734 April–June 2026 comparison flights at T−2 and T−6 historical proxy horizons, then simulated complete loss of FAA, METAR or both in the *already trained* combined model. Comparators were separately trained remaining-source models. No new final sealed test, prospective source receipt or flight outcome.

| Historical T−2 target | Missing source | Frozen JOINT masked AUC / Brier | Independently trained fallback AUC / Brier |
| --- | --- | ---: | ---: |
| Cancellation | FAA | .68586 / .015935 | weather .73936 / .015675 |
| Cancellation | METAR | .82083 / .044787 | FAA .81135 / .014700 |
| Cancellation | Both | .58156 / .054494 | static .60268 / .016062 |
| Cancellation or departure delay ≥60m | FAA | .67890 / .090510 | weather .70264 / .086678 |
| Cancellation or departure delay ≥60m | METAR | .70900 / .124187 | FAA .73113 / .081397 |
| Cancellation or departure delay ≥60m | Both | .59208 / .162682 | static .64817 / .090725 |

**Finding:** on this already inspected cohort, the independently trained remaining-source fallback had lower Brier loss in all six T−2 outages, sometimes dramatically. A masked JOINT model with original full-feature calibration is an out-of-distribution stress test, **not** a retrained missingness-aware candidate. Brier is more important than ranking alone when conveying a probability to advisors; for example, missing METAR cancellation AUC remains .82083 even though its Brier explodes to .044787. Do not ship threshold routing or declare this a fresh generalization result from these exposed months.

The artifact also contains T−6 results, per-day paired Brier intervals and same-flight 5/10/20% advisor review comparisons. Its source clock is a historical proxy, not an original 2026 receiver timestamp. This refines model engineering direction: build qualified source-specific fallback models, evaluate calibration and review burden, and only later test a prospective switching policy.

## Runnable prospective sample selection — without buying one API unit

[Pure window planner](../scripts/pilot-prospective-sample.mjs) with [fictional source](../examples/prospective-windows-synthetic.json) and [regression tests](../tests/pilot-prospective-sample.test.mjs). To test: `node scripts/pilot-prospective-sample.mjs examples/prospective-windows-synthetic.json`; no network, API key or traveler data.

- Before outcome data, prepare a complete **external, schedule-based candidate frame** of future four-hour UTC airport windows. Fix HUB/MID/REGIONAL tiers using a published historical schedule/BTS period, not the current model or delayed flights; declare quotas and seed once and preserve the exact input as a private versioned original with a content hash. This script does not download or independently validate that schedule.
- Only `airport`, `tier` and `startUtc` enter each candidate. The code rejects extra fields such as `outcome`, `modelScore`, `traveler`; ensures future aligned windows and duplicate refusal; assigns SHA-256 seeded lottery ranks inside each tier. Selection remains unchanged under input row permutation.
- Record **eligible windows, selected windows, inclusion probability and inverse-probability design weight** per tier and for each selected window. Never substitute a high-yield window after an empty or failed one. An empty tier stays visibly empty.
- Sampling probability is at the **window level**, not a certified per-flight inclusion probability: actual board coverage, flight identity, all flights within a window, late schedule changes, missing source clocks and outcome follow-up must still be counted and reconciled. These weights cannot be used on convenience-sampled TravelPlex itineraries or selectively observed flights.
- The seed commitment and frame hash enable an auditable original plan but are self-attested unless independently timestamped before opening the outcome data. This sample itself does not prove customer readiness or representativity across airlines, seasons, unseen airports or the entire United States.
- A separate future cost study must measure board cost, provider quotas shared with UV022, deduplicated eligible flight yield, real source issuance/receipt/durable clocks, and cancellations versus physical gate-out qualification. Reserve enough authorized budget for follow-up, provider rights and retention. No new collector, API request, subscription, scheduler, DB, model promotion or production activation is included.

## Combined team direction

Mahid's V2/V3 LightGBM, source code and live feed; Almurtada's itinerary importer; and the owner's public BTS/FAA/METAR/TAF/CatBoost experiments remain **one team**. Public-source models should progress independently of the uncommissioned AeroDataBox supplement. The customer watchlist is a workflow sample, not an accuracy-training sample. The original UV022 Phase 5B/7B and Packet A/B offer scientific ideas, not license or authority to reuse the old study, data, roles or paid entitlements.

## Executable capture and outcome-coverage reconciliation

The same planner now exports `auditProspectiveWindowCoverage(selection, observations)`, a **pure, offline** counter that requires one row for *every* originally selected airport/time window, including missed and partial captures. Each row declares `id`, `captureStatus` (complete/partial/missed), and integer counts for `eligibleFlights`, `matchedFlights`, `t2FrozenScores`, `knownCancellationLabels`, `knownMaterialLabels`. A missed window must have all counts NULL; a partial window cannot claim a full eligibility denominator. Complete windows require a full numeric frame census and nonincreasing hierarchy of recorded status counts. Invalid counts, omitted, extra or duplicated windows refuse.

A deliberately fictional example of four sampled windows: two complete, one partial and one missed. Suppose the two complete windows contain 20 eligible flights and 12 frozen T−2 scores: the honest metric is **12/20 = 60% of flights in complete windows**, plus **2/4 = 50% complete-window coverage**. The all-selected flight capture percentage is **NULL**, not 60%, because missed and partial windows lack complete flight denominators. Each HUB/MID/REGIONAL tier retains its own window completeness and score/label yield. This explicitly prevents a common survivorship bias where failures disappear and a misleading accuracy denominator remains.

The counts are operator-reported; this module does not obtain independent original schedule evidence, actual paid provider receipts, uniquely reconcile physical flight IDs, certify source licensing, use UV022 data or establish cancellation/material scientific truth. A separate genuine source-identity/clock/outcome qualification remains necessary. This is a tested data-quality and sampling accounting component, **not** a running collector or a new customer promise.
