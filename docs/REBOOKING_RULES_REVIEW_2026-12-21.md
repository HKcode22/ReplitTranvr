# Rebooking rules review, round 5 (2026-12-21)

Mahid's peer review examined whether the existing pilot PR #1096 advisor-only rules engine has documented sources, covers TravelPlex-relevant scenarios, and preserves uncertainty. Gaps were fixed with research, not by sending more cases to the agent. Every new rule below carries its source in the data (`carriers.json`, `federal.json`, `hotel-tiers.json`, `policies/washu.json`, `airport-tz.generated.ts`) with an access date and a tag (VERIFIED, SECONDARY or INFERRED). Research notes: `research/round5/` in the shared rules engine folder (credits.md, federal-audit.md, legacy-b6.md, lcc.md, hotel-tiers.md, agency-stakes.md).

Hamza's change of 2026-12-19 (the private browser shows every answer as "agent must verify", with coverage, cost, PNR lines and routing withheld) is unchanged. His wording in the rules page text was carried into the engine source so the rebuild keeps it.

## What was wrong and is now fixed

| Area | Gap | Fix | Source |
|---|---|---|---|
| DOT refund right | On a connecting trip, a changed connecting airport returned "refund" for every traveler. | Counts only for a traveler with a disability (and their companions); otherwise "unknown, check the final arrival". | 14 CFR 260.2, 260.6(b), 399.80 (eCFR, VERIFIED) |
| DOT refund right | The 3-hour test ran on one leg, not the trip. | Late arrival is measured at the final destination, early departure from the trip's origin; one late leg on a longer trip is "unknown" until the airline's full new itinerary is known (new input `newFinalArrivalLocal`). | 49 USC 42305(d), 14 CFR 260.2 |
| DOT refund right | A departure delay was treated as the arrival delay. | Labeled as an estimate; within 30 minutes of 3 hours it is "unknown" (Travnr margin, `federalEstimateMarginMinutes`). | 14 CFR 260.2 |
| DOT refund right | Refund stayed "yes" after the traveler accepted the rebooking, a credit or flew. | New input `travelerResponse`; acceptance ends the right. Every confirmed case now tells the agent not to accept for the traveler without their say-so. | 14 CFR 260.6(a) |
| DOT text | Agency refund clock, service fee rule, wheelchair pause end date. | Clock starts when the airline tells the agency; service fee kept only if per passenger and disclosed; wheelchair pause text stops on 2027-04-30. | 14 CFR 399.80(l); FR 2026-15835 |
| Credits | Delta credit counted from the credit's issue date. | 12 months from the original ticket date (Delta's current page, stricter than the 2022 agency page). | delta.com eCredits page (VERIFIED) |
| Credits | Only 4 airlines had credit rules. | Added JetBlue, Alaska (12 months or 30 days from the cancel, whichever is later), Hawaiian, Frontier, Allegiant, Sun Country, Breeze, Avelo. 5-year disruption credits shown as a note; the shorter date stays until the agent confirms. | Each airline's page; Frontier, Breeze and United terms SECONDARY |
| United | Contract revised 2026-11-11 bars AI agents from making, modifying or servicing a ticket (Rule 6.J.6) and lets United cancel such reservations (Rule 5.H). | Every case with a United ticket or option carries a task: a TravelPlex agent makes every United change by hand; Travnr's text is advice only. | News reports of the contract text (SECONDARY); confirm on united.com |
| American | Schedule change threshold unknown; no alternate airport radius. | Planned change greater than 61 minutes is rebooked free by AA's agency policy (window 7 days either way), refund at 181+ minutes, 300-mile alternate airport. | SalesLink Schedule Change (updated October 2026), IROPS page |
| Delta | Basic detection read the 7th character only and missed Comfort and First Basic; First Basic dated 2025-11-06. | Second-to-last character B, 1, 2 or 6; First Basic from 2026-07-08. Basic under a bulletin with the class sold out: charge waived, fare difference collected. Same class open: agent checks, with Delta's exact steps. | Delta fare basis structure page; Travel Exception Policy agent guidelines |
| Alaska | No agency schedule change rule. | More than 60 minutes: rebook day before, same day or day after, same cabin, Alaska flights, tour code ASSC (027 stock). Saver detected by class X or 7th character B. | Alaska agency Schedule Change Policy, Saver guide |
| JetBlue | No Base fare signal. | Fare basis ending 1 is Base, 5 standard, 9 Flex. | JetBlue agency Fare Options page |
| Avelo | Rebooking window was later dates only. | 7 days before or after, same route. | Avelo flight disruptions page |
| Breeze | No contract, no rebooking rule. | Free rebooking within 14 days after a cancellation, change or 2+ hour delay, same airports, Breeze only; agency tickets change only through the traveler's Breezy Rewards account. | Breeze contract of carriage (2025-03-20) |
| Allegiant | Not known that agencies can't change tickets. | Task: traveler deals with Allegiant directly. | Allegiant travel alerts page |
| Southwest | Agency rules came from the consumer page. | GDS policy (updated 2026-09-24): reissue only, Basic can't be reissued except to upgrade, WAIVESC and IROP endorsements, credits not usable in a GDS. | Southwest GDS policy |
| Debit memos | Only waiver code and leftover HX segments were covered. | Inactive segments (HX, NO, UN, UC, SC, US, WK, TK) cleared 24 hours before departure; duplicate tickets and voids; churning and second PNRs; phone approvals recorded; AA SKCHG only on a real schedule change, refunds only while HK, reissue 3 days out; Delta married segments $600, manual exchange $100, passive segments; Alaska reissue window and tour code; JetBlue endorsement text and refund cancels. | AA, Delta, Alaska, JetBlue debit memo pages; ARC Debit Memo Working Group |
| WashU | Disruption-relevant lines missing. | Managed channels (TravelPlex or SWABIZ), seat and bag fees reimbursable, single occupancy and Drury code, meals one method per trip, rental accounts and no counter insurance, no flight insurance, Olin prior approval. | WashU Business Expense Policy (2026-10-20), Travel Services page, Olin airfare page |
| Hotels | Brand tiers were Travnr's own guess. | STR chain scales (CoStar, updated February 2026), 128 brands. Grand Hyatt, Andaz, Omni and Loews are luxury; Drury is upscale. | CoStar STR Chain Scales page |
| Time zones | Hand-made state map; Adak had no daylight saving; several split-state airports wrong. | IANA zone per airport from mwgg/Airports (MIT), offsets from the runtime's time zone database; state map only as fallback. | mwgg/Airports (SECONDARY) |

## Still open

- United: everything on united.com (agency IROPS window, waiver field, Basic pattern, the AI-agent rule text). The site needs JavaScript and could not be read.
- Minimum connection time: no airline publishes a per-airport table. 45 minutes stays a flag-only comfort margin; the GDS-priced connection is the legal test.
- Sun Country fees, Breeze credit term, Frontier contract text, Avelo Cash term, Southwest contract section 9.
- JetBlue's two pages disagree on where a waiver code goes when a corporate tour code is in the box (task tells the agent to ask).
- Alaska waivers: a ticket that only connects through a listed airport stays "agent checks".
- Questions for John and storage for audit records: unchanged (gaps.md 7 and 8).

## Tests

Engine: 240 tests pass (`node --test tests/*.test.ts`), including 10 new scenarios (R01 to R10) and 9 new unit tests. Pilot branch: `npm test` passes with the rebuilt bundle.

The bundle is now built with `scripts/build_pilot_bundle_node.mjs`, which uses Node's own type stripping and needs no packages (esbuild was not available here).


### Owner integration note

Imported exact original Mahid-generated rules source from [PR #1100](https://github.com/HKcode22/ReplitTranvr/pull/1100), without changing existing pilot booking routes, PNR storage, traveler mailbox or UI. Existing rules engine was unmodified since peer fork. Rules remain advisor-only, not a real-time policy authority or permitted auto-ticket service. United AI-agent servicing limitations have independent contemporary reporting, while individual airline terms, credit expiry, tier labels and travel-agency waiver rules must still be checked by an authorized human against primary sources. The peer's reported off-repository 240-rule test suite was not independently reconstructed by this merge; exact-head pilot GitHub CI is separately required.
