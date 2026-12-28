# What the provider's terms say about keeping and training on data

Read 2026-12-28 from https://aerodatabox.com/terms/ (marked "Last updated: October 11, 2026") and
https://aerodatabox.com/pricing/. An AI agent's reading through a page-reading tool, not legal
advice. Articles 1 to 6 and 5.5 to 5.8 were returned as written; Article 7 onward only as a
summary. Check a quote against the page before relying on it.

## Plans

| Plan | Price a month | Units | How long responses may be kept |
| --- | --- | --- | --- |
| Basic, Starter, Pro, Pro 2 | lower tiers | lower | Standard: at most 7 days |
| Ultra (API.Market or RapidAPI) | $37.50 / $40 | 50,000 | Standard: at most 7 days |
| Ultra 2 (API.Market only) | $75 | 150,000 | Extended: any length while subscribed |
| Growth (direct) | $99 | 400,000 | Extended: any length while subscribed |
| Mega (API.Market / RapidAPI) | $187.50 / $200 | 500,000 | Extended: any length while subscribed |
| Scale (direct) | $499 | larger | Extended, plus one year after cancelling |

Marketplace subscribers keep an older price and quota until they subscribe again. That is why
this project's RapidAPI plan shows 60,000 units (quota run 52307587100, Dec 28). The plan's name
and price were not read from the billing page. It is treated as a standard 7-day plan.

## What applies here

| Question | What the terms say | Effect here |
| --- | --- | --- |
| Raw response data | At most 7 days, or the response's max-age, unless the plan allows more (5.5); delete once its purpose is served | Our limits are 23 hours and 168 hours |
| Airport, airline, aircraft-type codes, flight numbers, registrations | May be kept indefinitely to identify, link and fetch again, not as a substitute for the service (5.8) | Kept to link. Not used as a model input |
| Derived works | The 5.5 time limit does not apply (5.6). A derived work draws on several retrievals over time or adds substantial independent data, adds its own analysis, and cannot be used to rebuild a record (Definitions) | See below |
| Selling derived works | No commercial sublicensing unless the plan allows it (5.7); use inside one's own product needs none | Nothing is sublicensed |
| Training machine-learning models | **Not addressed** | No written permission or ban |
| Combining with other sources | No ban found | NOAA values keep NOAA's terms |
| Sharing a key | Not with third parties; people using it on your behalf are allowed (6.1) | A teammate's use needs to be on the subscriber's behalf |
| Cancelling | Delete the provider's data except what 5.5 and 5.8 permit | |

## The values a kept record holds

- Flight values (scheduled arrival, revised departure, reported status) are single-record values
  kept as coarse bands. Whether one flight's band meets all three derived-work tests is not
  certain: it draws on one response.
- Airport busyness is a count over many departures of one response, kept as a band. It adds
  analysis and cannot rebuild a record, but it also draws on one response only.
- Visibility and wind come from NOAA reports, not from the provider.

## Owner's decision (2026-12-28)

The basis for keeping and training on the kept rows is Packet B
(`CURRENT_GOVERNANCE/PACKET_B_DERIVED_RELEASE.md`): coarse values are derived before the source
data expires, and the long-lived rows cannot rebuild a provider record. That document also says a
provider reply is not a project hold and that no duplicate email is sent. No further email will be
sent. The terms still say nothing about training either way; this is the owner's decision, not a
written permission from the provider.

## What an extended-caching plan would and would not change

It would allow airport, carrier, route and times to be kept, at full precision, while the
subscription lasts. It would not make them permanent, would not by itself permit selling them,
and needs a new retention rule in this system first (checklist item 54). Records already made
keep the rule they were made under.
