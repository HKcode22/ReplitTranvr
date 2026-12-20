# How Travnr decides on rebooking

For John and the TravelPlex team. The same text is on the private booking review at /rules (server/booking/rules.html).

For each traveler on a disrupted flight, Travnr checks every rebooking option against airline rules, airline waivers, DOT refund rules and the client's travel policy. It tells the agent what each option costs, who pays and what to check. It never books, changes or cancels anything.

## The answers

- **Covered by a waiver.** The airline's event waiver covers the change at no cost. Travnr shows the waiver code and the box it goes in.
- **Covered by the airline's rebooking policy.** The airline cancelled or changed the flight and rebooks on its own flights at no cost.
- **Allowed with a fee.** Change fee and fare difference, or a new ticket on another airline and what happens to the old one: refund, credit (with its expected expiry) or nothing.
- **Needs approval.** Allowed, but the client's travel policy says someone has to approve it, and Travnr names who.
- **Not allowed.** A written airline rule forbids it, for example an airline that stopped flying.
- **Agent must check.** Something is missing, out of date or unclear. Travnr says what to check instead of guessing.

## The checks, in order

1. **Check the input.** Bad dates, missing flights, a missing ticket issue date or a missing departure time stop the check. Every option then goes to the agent with the reason.
2. **Check the trip is in the pilot.** Every airport must be in the 50 states or DC, and the airlines must be in Travnr's data and still flying. Anything else goes to the agent.
3. **Build the trip.** Which flights are on the same ticket, which are already flown, where the traveler is now, and whether the ticket also holds a return flight.
4. **Check DOT refund rights.** If the airline cancelled the flight or changed it a lot (3 hours or more, another airport, more stops, a lower cabin), the traveler can choose a refund. If the agency took the payment, the agency owes it.
5. **Match airline waivers.** Each waiver condition is checked: airports, travel dates, ticketed-by date, ticket stock, fare type, check-in status and whether the waiver is still open. Only waivers read from the airline's own page can give a covered answer.
6. **Check whether the airline acted.** A cancellation, an airport change or a delay past the airline's limit means the airline's own rebooking policy may apply. A prediction alone does not.
7. **Price each option.** Same airline: waiver, then the airline's rebooking policy, then the ticket's own change rules. Another airline: a new ticket, and what the old ticket is worth.
8. **Check the client's travel policy.** Cabin, fare limits, approval lines, preferred and banned airlines. The policy in force today is used. Breaking a policy asks for approval; it does not block.
9. **Flag what looks unreasonable.** Much more expensive than a similar option, a short connection, arriving hours later, or another airport. These are flags for the agent, never blocks.
10. **List the agent's tasks.** Hotel nights, rental cars, meetings, separate tickets, wheelchair and minor requests, waiver codes, cleanup after the reissue, and the unused-ticket report for credits.
11. **Say who acts now.** From the agency's office hours: the desk if open, the after-hours line if the traveler cannot wait, the airline if it is too close to departure for an agency change.
12. **Write the record.** Remark lines for the PNR, and an audit record with the rule and policy versions used. Where the app stores it, it is kept 39 months. Names, phone numbers and full ticket numbers are left out of the record.

When data is missing, old or unclear, Travnr says "agent must check" instead of guessing. Cost and convenience give flags, never blocks. Only a written airline rule gives "not allowed".

## What agents still do

- Book, change, reissue and cancel. Travnr never does.
- Confirm the price in the GDS. If the GDS automated exchange prices it differently, the GDS wins.
- Get approvals from the client when Travnr says one is needed.
- Rebook or cancel hotels and cars. Travnr lists the tasks and never touches them.
- Check every answer marked "agent must check".
- Talk to the traveler and the airline.
- Record what they chose, so the audit record shows what happened.

## Added for the paid pilot

- Credit expiry: when an old ticket turns into airline credit, Travnr gives the date it expects the credit to run out (American, Delta, United, Southwest) and flags a credit that has already run out.
- Office hours: Travnr knows TravelPlex's hours (Monday to Friday, 8:30 to 5:00 Central) and its after-hours line, and says who should act now.
- PNR remarks: short lines with the date, the answer, the waiver code and the rule version, ready to paste into the PNR.
- Groups: when several travelers are on the same flight, Travnr counts seats against travelers, warns when travelers get different answers, and flags 10 or more for the airline's group desk.
- Audit record: what Travnr said, which rules and policy version it used, and what the agent chose, kept 39 months where the app stores it.
- Privacy: the engine does not need names, emails, phone numbers or full ticket numbers, and does not store them.
- Policy versions: when a client changes its policy, the old version stays on file and Travnr uses the one in force on the day of the change.

## In the pilot workspace today

- The rules check runs on the private, local booking review, next to the imported itineraries. It is not on the public demo.
- The agent picks an imported trip and types the ticket facts and the options for one check. Nothing typed is saved.
- The check refuses names, PNRs, full ticket numbers and any other extra field.
- Audit records and saved policy versions need storage the pilot does not have yet. Until that storage is approved, the agent records the decision in the GDS as today.

## What Travnr does not know yet

- United's agency rules sit behind its login, so United cases often go to the agent.
- Some smaller airlines, and rules the airlines do not publish (for example whether Delta waives the fare difference on Basic tickets during a storm).
- Live waivers: the pilot needs a daily feed or a person adding them. Old waivers in the data are for testing.
- Credit expiry for airlines other than American, Delta, United and Southwest. Travnr says so and the agent reads the date from the credit record.
- Each client's booking tool settings and its approval steps.
- International trips. They go to the agent.

## TravelPlex office hours on file

Monday, Tuesday, Wednesday, Thursday, Friday, 08:30 to 17:00 Central. After-hours line: 1-800-669-1430. Groups of 10 or more by phone. Source: WashU travel services page. Holidays are not on file yet.

## Airlines in the data

| Airline | Fare types | Rebooking policy | Credit expiry rule | Test waivers |
|---|---|---|---|---|
| American Airlines (AA) | 6 | yes | yes | 3 |
| Delta Air Lines (DL) | 9 | yes | yes | 4 |
| United Airlines (UA) | 8 | yes | yes | 3 |
| Alaska Airlines (AS) | 5 | yes | no | 8 |
| Hawaiian Airlines (HA) | 0 | no | no | 0 |
| Southwest Airlines (WN) | 4 | yes | yes | 4 |
| JetBlue Airways (B6) | 3 | yes | no | 3 |
| Frontier Airlines (F9) | 6 | yes | no | 4 |
| Allegiant Air (G4) | 2 | yes | no | 0 |
| Sun Country Airlines (SY) | 1 | yes | no | 2 |
| Breeze Airways (MX) | 5 | no | no | 2 |
| Avelo Airlines (XP) | 2 | yes | no | 1 |
| Contour Airlines (LF) | 0 | no | no | 0 |
| Southern Airways Express (9X) | 0 | no | no | 0 |
| Cape Air (9K) | 0 | no | no | 0 |
| Boutique Air (4B) | 0 | no | no | 0 |
| Advanced Air (AN) | 0 | no | no | 0 |
| JSX (XE) | 0 | no | no | 0 |

The test waivers are past events, kept to test the matching. Live waivers are added in the app as airlines publish them.

## Client policies Travnr has a copy of

- Federal Travel Regulation (federal employees) (version 41 CFR 301-10 / 301-11 as of 2026-12)
- JPMorgan Chase Supplier Travel & Expense Standards (version Effective 2025-01-01)
- Saint Louis University (version Travel policies page (no date shown), read 2026-12-19)
- Stanford University (version Fingate airfare 2026-10-05, lodging 2026-11-06)
- Washington University in St. Louis (version Business Expense Policy, updated 2026-10-20)

These come from public policy pages. TravelPlex can save its own version for each client in the app; Travnr then uses that one.

## Open questions for TravelPlex

1. Which GDS do your agents ticket in, and which queues carry schedule changes?
2. Do you get waiver alerts from a service today, or does someone read airline pages?
3. How do agents enter waiver codes today, and what debit memos have you had this year?
4. Who answers the after-hours line (1-800-669-1430), and can they reissue tickets or only take messages?
5. What can an agent approve alone after hours, and up to what amount?
6. Which holidays is the office closed?
7. For WashU: the Concur setup, and what WashU wants for extra nights and weather cancellations.
8. Do clients want the policy in force when the trip was booked or when it is changed? Travnr uses the day of the change.
9. How long do you keep records today? Travnr keeps 39 months by default.
10. Who is merchant of record on your tickets? This decides who owes a DOT refund.
11. Four or five travelers for the pilot, so the engine can run next to your agents and the answers can be compared.

Travnr has no measured accuracy figures yet. The pilot is how we find out where the engine and the agents disagree.

Engine 0.4.0, rules 2026-12-20.1-321fd9ef.
