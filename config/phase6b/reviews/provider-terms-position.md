# What the provider's terms say about keeping and training on data

Read 2026-12-28 from https://aerodatabox.com/terms/ (marked "Last updated: October 11, 2026").
An AI agent's reading through a page-reading tool, not legal advice. Quotes should be checked
against the page. Plan terms on the pricing page were not read and may change the limits.

| Question | What the terms say | Effect here |
| --- | --- | --- |
| Raw response data | No more than 7 days, or the response's max-age if set (5.5.4) | Our limits are 23 hours and 168 hours |
| Airport, airline, aircraft-type codes, flight numbers, registrations | May be kept "Indefinitely, for the purpose of identifying, linking, and subsequently retrieving" them; no substitute for the service (5.8) | Keeping them to link is covered. Using them as a model input is not one of the listed purposes |
| Derived works | The 5.5 time limit does not apply (5.6). A derived work draws on several retrievals, adds analysis, and cannot be used to reconstruct a record (Definitions) | Kept values are coarse bucket numbers. Whether one flight's bucketed row meets all three tests is not certain |
| Training machine-learning models | **Not addressed** | No written permission or ban |
| Resale | No resale or sublicensing of contents (5.2) | Nothing is shared |

## Owner's decision (2026-12-28)
The basis for keeping and training on the kept rows is Packet B
(`CURRENT_GOVERNANCE/PACKET_B_DERIVED_RELEASE.md`): coarse values are derived before the source
data expires, and the long-lived rows cannot rebuild a provider record. That document also says a
provider reply is not a project hold and that no duplicate email is sent. No further email will be
sent. The terms still say nothing about training either way; this is the owner's decision, not a
written permission from the provider.
