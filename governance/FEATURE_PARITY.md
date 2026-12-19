# Feature comparison — public BTS pilot versus UV022 scientific targets

The 16-field scientific comparison comes from the [original UV022 field-parity audit (preserved at the pre-cleanup commit)](https://github.com/HKcode22/ReplitTranvr/blob/efdd3313c0daed09fe985904969712dad4b70799/CURRENT_GOVERNANCE/REFERENCE/FIELD_PARITY_AUDIT_NO_GO.md) and its frozen Phase 5/Amendment E source references. That document is deliberately **not present locally** in this pilot-only tree. This document is a **source substitution assessment only**; it does not rename a provider field, authorize a new scientific study or assert the original v3.9 protocol's model parity.

| Original as-of predictor | BTS pilot availability | Requirement for genuine Phase 6B equivalence |
|---|---|---|
| origin_icao | NOT EQUIVALENT: BTS Origin is IATA, not ICAO | Audited IATA/ICAO crosswalk with identity validity |
| destination_icao | NOT EQUIVALENT: BTS Dest is IATA | Audited crosswalk and directional identity |
| operating_carrier | PARTIAL: BTS Reporting_Airline may be reporting, not operating identity | Confirm actual operating carrier and codeshare |
| scheduled_arrival_utc | NO: CRSArrTime not UTC provenance | Timestamped as-of origin schedule with timezone and observed issue |
| provider_revised_departure_utc | NO | Versioned schedule revisions available at prediction cutoff |
| reported_pre_departure_status | NO | Actual published as-of status with issue and capture clocks |
| origin_metar_visibility_m | NO | Independent METAR observations with station and availability timestamp |
| origin_metar_wind_kt | NO | Same METAR timestamp and unit normalization |
| origin_taf_flight_category | NO | TAF forecast issued no later than cutoff; valid at departure |
| destination_taf_flight_category | NO | Destination TAF issue/validity plus correct destination station |
| prior_aircraft_turnaround_minutes | NO | Prior actual leg, verified tail identity and timely turnaround |
| prior_aircraft_adsb_not_ground_reported | NO | Authorized ADS-B state at cutoff, separate from physical gate-out |
| prior_aircraft_adsb_position_age_seconds | NO | As-of state-clock age and missingness |
| prior_route_departure_delay_median_minutes | NOT YET: historical BTS outcomes could enable past-only aggregate | Strict past-only, support-counted route history available before cutoff |
| prior_airport_departure_delay_median_minutes | NOT YET: BTS can enable past-only airport aggregate | Strict past-only, support counts and missingness |
| airport_congestion_1h | NO | Real-time or archived as-of congestion count, with exact window |

**Conclusion:** zero fields are presently *proven identical* to the original ADB-based 16-feature contract. The pilot deliberately uses a different static feature schema, including scheduled local hour, distance bin, month/day, route and reporting-carrier code, to test a smaller commercial hypothesis. Do not call it "our Phase 6B model," imply a six-hour alert, or merge its public-data labels with signed UV022 Packet B.

## Outcomes and custody
- Pilot label: cancellation OR BTS-reported gate-departure delay >=15 minutes. It is a binary operational-disruption proxy, not continuous signed gate-out delay. Cancellation, physical gate-out, schedule revision and ETA must remain distinct for the original scientific study.
- BTS monthly files are retrospective. Public availability does not prove what a flight's schedule looked like at T-24/T-6/T-90; use actual recorded issued-at times in any later prospective demonstration.
- Original Phase 6B retains its exact 20/5/6 *calendar and identity* split, rights, Packet A/B retention and approval. This pilot uses 20:5:6 proportions across independent public dates only; there is no shared test partition or original source license.
- Public data is not license to copy privately captured tickets, PNR, flight-provider terms data, internal GDS fares, waiver codes or traveler identities into models. Commercial vendor and customer data use each need their own rights decision.

## Prioritized optional expansions
1. Safest customer pilot value: prospective schedule and risk receipt clock at T-24 and T-6, with advisory/manual FlightAware-status comparison; never claim live status without a real provider or customer-authorized status source.
2. Add past-only route/airport aggregate histories to the public baseline with an explicit per-row availability cutoff and regression tests for shuffled/future records.
3. After license review, weather forecasts should use **historical issued forecast runs**, not hindsight actual weather; NOAA TAF issue time or an appropriate licensed historical-forecast archive. Forecasts can improve weather signals without ADB.
4. Tail and inbound-aircraft data require permitted source access and verified physical leg association. Do not use OpenSky's non-commercial API in a commercial customer workflow without an appropriate licence.
5. Only then evaluate a richer model against a prospective untouched test set. Recheck discrimination, calibration, subgroup coverage, false alerts and actual actionability.

Source: https://www.transtats.bts.gov/OT_Delay/ and https://aviationweather.gov/data/api/ . Read the full governing current library and exact scientific rights before any original-study integration.


**Governing status:** This is a reference crosswalk under [PILOT_CONTRACT.md](PILOT_CONTRACT.md). It cannot authorize original-study changes or imply that reporting codes are equivalent to signed operating-leg identity.

See [PREDICTION_FEATURE_PLAN.md](PREDICTION_FEATURE_PLAN.md) for all raw column classifications, candidate feature ladder, exact research scope and known gaps. Rich BTS schedule features do not establish UV022 as-of equivalence.
