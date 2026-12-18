# Competitive strategy: the agency decision layer, not another aircraft tracker

**Current pilot decision — December 18, 2026.** This is a public, customer-neutral document. Product capability assertions about competitors are based on the linked public descriptions, not access to their proprietary models, enterprise contracts or a head-to-head benchmark. We cannot assert that an undocumented feature is impossible, absent from every tier, or unavailable through their partners.

## What FlightAware actually does
FlightAware aggregates aviation data, including live aircraft positions, flight schedules/status and operational context. Its publicly described HyperFeed combines multiple sources through proprietary machine-learning/rules systems. Its Foresight predictive service uses historical flight/weather data, live positions, airport conditions, schedules and aircraft metadata. Publicly listed predictions include runway arrival, landing and gate-arrival ETA, and taxi-out duration (starting three hours before scheduled pushback). It offers recurring predictions, configurable flight-event alerts, query-based AeroAPI and streaming Firehose. Its public materials describe global historical data at petabyte scale. Its exact training architectures, labels, validation splits, probabilities, customer-specific accuracy and pricing/rights are not independently known to us. Vendor performance claims are not proof of superiority in our target segment.

Public references reviewed Dec 18:
- [Foresight product description and FAQ](https://www.flightaware.com/commercial/foresight/)
- [AeroAPI product](https://www.flightaware.com/commercial/aeroapi/)
- [Firehose and HyperFeed](https://www.flightaware.com/commercial/firehose/)
- [AeroAPI historical data release](https://blog.flightaware.com/new-flightaware-aeroapi-release-more-ways-to-access-historical-data)
- [AeroAPI FAQ and historical endpoints](https://www.flightaware.com/commercial/aeroapi/faq.rvt)

## Honest comparison
| Dimension | FlightAware documented strength | Travnr today | Target hypothesis |
|---|---|---|---|
| Real-time aircraft tracking | Broad coverage, live positions and flight status | No live feed | Use authorized status/evidence where necessary; do not rebuild a worldwide tracking network |
| Predictive intelligence | Foresight ETA, taxi-out and arrival-runway predictions; substantial historical + live inputs | Retrospective BTS composite classifier and research challengers | Explicit predeparture cancellation and conditional delay severity distributions, measured at fixed issue horizons; benchmark on real comparable data |
| Notifications | Event alerts and configurable APIs | No live notices | Advisor review queue ranked by material traveler impact and time-to-act, constrained by alert budget |
| Agency workflow | Public flight-data products support downstream integrations; enterprise/partner capabilities not fully known | Anonymous two-schedule comparison and verification checklist | Combine existing monitoring with itinerary context, verified policy/waiver/ticket/fare checks, human-approved intervention |
| Evidence and uncertainty | Proprietary predictive system; public descriptions do not expose our desired per-case experiment receipts | Artifact checksums, historical metrics and explicit missingness | Timestamped reason/evidence, separate uncertainty, measured abstention and outcome audit |
| Cost and access | Commercial products and terms; actual quote depends on usage | Public BTS baseline; no live source selected | Simple agency-specific integration and demonstrable net benefit; no unverified cost superiority claim |

A flight-status feed is an important input, not a full agency workflow by definition. FlightAware may already support related workflows via customers, enterprise offerings and integrations. Other vendors also compete directly in disruption management, corporate travel and rebooking: [mTrip](https://www.mtrip.com/disruption-risk-management/), [ITS](https://www.its.com/traveler-disruption), [Navan](https://navan.com/blog/travel-disruption-management). Our idea is not unique simply because it combines alerts, rebooking and policy. We need a sharper buyer-specific benefit.

## Our proposed wedge
An independent travel agency does not need another general-purpose aircraft map. It needs to know which of its already-booked trips deserve scarce advisor attention **now**, whether the potential disruption matters to the traveler, and what can actually be done within ticket and client rules. Make Travnr complementary to the agency's current status tools initially rather than require replacing them.

1. Prioritize by likely material impact and actionable time remaining, not only a raw delay probability. Distinguish cancellation, moderate/major delay, connection risk and arrival outcomes. Never combine unknown inputs into confident predictions.
2. Preserve an independently time-stamped prediction and its evidence, original departure schedule, coverage and uncertainty. Compare against the agency's existing alert time for the same flight, not an invented vendor alert or an eventual status record.
3. Match each option to the verified itinerary and approved carrier, fare/change/waiver rules, available inventory, arrival constraint and corporate spending policy. A different-carrier fare is not automatically a free reissue. Unknown facts stay unknown.
4. Human review: surface only bounded review candidates; require authorized advisor to confirm ticket, policy and action. No automatic purchase or notification in this sprint.
5. Measure economic value: advisor minutes saved, fewer unnecessary reviews, confirmed eligible actions, avoidable disruption costs and traveler outcomes. Record the failures too.

### Concrete hypothetical scenario (not a real flight, not a forecast)
A 60-minute delay on a nonstop with a flexible meeting may be less urgent than a 25-minute delay on a traveler with a short verified connection. A traveler eligible for a real waiver may have a useful earlier intervention window; another traveler on the same flight may face a large fare difference or a restrictive policy. The objective is not "find the lowest model score" but "identify evidence-supported, feasible, valuable advisor action." Current anonymous demo can illustrate schedule comparisons and unknown checks, not actual itineraries, verified alternatives or these outcomes. Build these capabilities before promising them.

## Acceptance protocol: how a buyer decides to use us
The primary prospective evaluation is paired on the same permitted itinerary/flight and actual reference process, with a frozen original schedule, prediction/notice time, evidence, observed outcome and an independent advisor review. Missing competitor timestamps are missing comparisons, not wins. Record source freshness and time horizon; do not use historical final records as simulated current alerts.
- Alert lead time = existing first relevant warning UTC minus Travnr first comparable actionable warning UTC; positive means Travnr earlier. Report paired count, median, distribution, late and missed cases, with denominators for missing/never-alerted. Distinguish tentative risk from confirmed status alerts.
- At an agreed fixed review budget (e.g. number of reviews per 100 watched flights; actual number set with agency), compare actionable precision, material-disruption recall, false reviews, severity-weighted misses and useful early notices. No choosing a threshold after seeing final test labels.
- Record per-case advisor effort/time, accepted/rejected actions and reasons; compare policy/waiver/ticket correctness with independent evidence, no fabricated fare savings or "avoided disruption" causal claims.
- 4–5 shadow travelers can reveal workflow fit and usability, not establish general accuracy or a statistically reliable lead-time advantage. Expand only with permitted data and a predeclared sample plan.
- Revenue hypothesis: charge for reduced decision friction and better service, not a claim of universally more accurate flight predictions. Customer acceptance requires measured net value, data rights and reliable operations.

## Engineering priorities
P0 this sprint: readable working anonymous demo, provenance, historical candidate comparison and separate outcomes. P1: as-of weather and safe source feasibility, decision budget and independent evaluation plan. P2: licensed/agency-approved live inputs, actual consented itinerary, GDS/waiver verification and prospective trials. Airborne ETA later; FlightAware already has mature ETA products. **No unqualified competitive claims, no paid acquisition, no production customer release by deadline merely because CI passed.**

## Stronger strategic conclusion — do not build what is already a commodity (Dec 18)
**Decision: focus on the independent agency's predeparture decision workflow, not another flight-data vendor.** FlightAware's actual Firehose documentation includes predicted OUT (gate departure), OFF, ON and IN times, plus extended prediction quantiles. Its strengths extend beyond ETA. We cannot claim that gate-out forecasts or uncertainty are our unique invention. [OOOI mapping](https://www.flightaware.com/commercial/firehose/faq.rvt); [message documentation](https://www.flightaware.com/commercial/firehose/documentation/messages).

### Direct competitors and substitutes
| Competitor | Evidence of overlapping capabilities | Implication for Travnr |
|---|---|---|
| FlightAware | [Foresight](https://www.flightaware.com/commercial/foresight/), [Firehose](https://www.flightaware.com/commercial/firehose/) provide predictive flight events and tracking | Do not compete on global coverage or claim exclusive predictions. Use status feeds as interchangeable inputs when authorized. |
| Cirium | [Trips API](https://www.cirium.com/analytics-services/trips-api/), [traveler services](https://www.cirium.com/industry-solutions/traveler-services/) offer trip monitoring, connection context and disruption intelligence | Itinerary-aware disruption alone is not novel; distinguish measurable agency workflow and cost. |
| mTrip | [disruption management](https://www.mtrip.com/disruption-risk-management/), [TMC platform](https://www.mtrip.com/en/software/tmc/) integrate bookings, affected travelers and post-booking workflow | Competes directly with our proposed agency layer; do not assert it only tracks aircraft. |
| Mantic Point | [waiver automation](https://www.manticpoint.com/product/waiver) matches affected bookings and applies waiver workflows | Waiver handling is already a product; do not build a generic waiver hub as a moat. |
| Navan | [disruption management](https://navan.com/blog/travel-disruption-management) describes waiver detection, rebooking and support | An integrated platform is a substitute, particularly if buyers already use it. |
| Existing manual process | Status alerts, spreadsheets, advisor judgement and existing GDS access | Low switching friction matters; compare against the actual current workflow, including manual effort. |

These are vendor-described capabilities, not independently measured effectiveness. **Verified gap is not established** for any of these competitors. An absence in public docs is not proof of absence. Product discovery should ask customers to demonstrate their actual current handling and compare real alternatives before committing to a broad build.

### What new value would justify building Travnr?
A narrow, testable wedge is **decision value per scarce advisor review, before disruption is confirmed, across the agency's existing booking/status tools without replacing the GDS**. The desired output is a ranked queue of cases worth investigating, with the material outcome, remaining time to intervene, known/unknown constraint evidence and the next verification step. It is not another flight alert or a chatbot that guesses airline rules. If existing tools already deliver the same workflow at acceptable cost and reliability, do not build it again. Use integration, a different buyer segment, or stop/pivot.

1. **Target the right outcome.** Separate cancellation and conditional severity (15/30/60/120-minute exceedance and quantiles), then when verified itinerary data exists, material traveler impact. Model rankings should target decisions and fixed advisor capacity, not maximize AUC alone. Evaluate at equal review budgets, not the same arbitrary probability threshold across rare and common labels.
2. **Actionability before status confirmation.** An earlier probability is not intrinsically useful; forecast evidence must be available as of issue, intervention still feasible, and expected benefit sufficient relative to review/change cost. Record the deadline and unknowns. A high-risk case with no preventive window must not crowd out a lower-risk but actionable case. Post-disruption recovery is a separate workflow, not discarded.
3. **Agency-controlled, auditable recommendations.** Keep booking ownership with the advisor, require actual eligibility, fare, inventory and client rules from authorized sources. Do not confuse an evidence checklist with an actual verified policy system. A partner's status feed may outperform our historical model; use it rather than compete where it is stronger.
4. **Prove incremental value.** Run paired reviews against incumbent alerts and competing products at equal workload; compare actionability, severity-weighted misses, actual timestamps, advisor minutes, total verified costs, and independently reviewed errors. Include no-alert and missing-data cases. Track false policy approvals as a safety constraint, not a tradeable metric. No fabricated counterfactual savings.

### Engineering and go/no-go gates
- P0: one working anonymous decision lab showing risk-only ordering versus impact/time/constraint-aware review; invented values explicitly marked. This is not a comparison against FlightAware. Fixed budget, no automatic actions, no customer data. Code in server/demo/decision-lab.mjs.
- P0 research: compare material-outcome rankings at 5/10/20 reviews per 100 same eligible flights per day, across the fixed Apr–Jun development dates. Include random/uniform expected recall and composite model baseline; no production threshold selection. These are flight-level retrospective proxies, not individual traveler value.
- P1: matched weather incremental experiment, eligible cohort and coverage; export portable evaluated candidate with exact parity, provenance and train-only domain checks. Do not auto-replace demo reference weights or claim dynamic prediction.
- P2: 4–5 consented shadow travelers, independent manual verification and actual incumbent timestamps; demonstrate usability, collect evidence for larger paired prospective comparison. Predeclare tolerable workload, material outcomes and value with agency. No live launch solely on sprint completion.
- **Kill/pivot criteria:** if customer discovery shows equivalent workflow already available at acceptable cost, or paired evidence after adequate sample finds no material decision benefit, stop replicating the capability; license/integrate existing technology or change the wedge. If a richer model does not improve equal-budget material-event capture, retain the simpler one and investigate data/target rather than add complexity. If lack of rights, reliable evidence or policy verification makes safe intervention impossible, no customer alerting.

### Defensibility is earned, not declared
Possible long-term assets: a lawful, timestamped paired outcome/decision dataset, reliable integration into agency workflows, repeatable evidence checks and measured operational value. A generic model, wrapper, or public BTS dataset alone is not a moat. Do not collect private booking records in this public repo. The seven-day goal is a credible prototype and research evidence; differentiated customer outcomes require independent prospective validation.
