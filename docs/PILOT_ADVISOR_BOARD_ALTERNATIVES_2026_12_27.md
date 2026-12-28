# Advisor alerts: rebooking options from the saved departures board (Dec 27, 2026)

Builds on `8dcee2028` and `93a5642a3` (reviewed alternatives on the alert card). Advisor-only: nothing contacts a traveler, books, holds or changes a ticket.

## What changed for the advisor

1. **Fill later nonstops from the departures board.** In the rebooking rules check, one button adds up to six same-route nonstop flights that leave at least 45 minutes from now and within 24 hours of the alerted flight. Same airline first, then others. They come from the origin airport departures board that the live feed already saved (`boards/<date>/<IATA>-<half>.json`). No AeroDataBox, GDS or airline call is made, so no extra units are spent. Cancelled, departed, diverted, identity-conflicted and arrival-time-unknown flights are left out.
2. **Labelled on the alert card.** After the rules check runs, options that still match a flight on the saved board show "from the departures board, schedule only". The server decides this by matching the flights against the board again; an advisor cannot make a typed option look board-sourced by naming it `BOARD-1`.
3. **Board options are schedules only.** No fares, seats, fare rules, interline eligibility or waiver facts. The advisor confirms each one in Travelport or Sabre. Connections still have to be typed.
4. **Add alternative regression test.** The typed-alternative form rejected every flight (escaped `\\d` in regex literals). Hamza fixed it in `93a5642a3`; this adds a test that types a full flight through the form.
5. **Refused checks say which field to fix.** The advisor page and the private booking review now list the rules engine's own field messages (for example `ticket.issueDate must be a real YYYY-MM-DD date`). A message about an extra field is replaced with a generic line, so nothing the advisor typed is echoed back.

## Files

| File | Change |
|---|---|
| `server/live/board-alternatives.mjs` | New. Reads saved board records, returns rules-engine options plus board status details. |
| `server/advisor-server.mjs` | New `GET /api/board-alternatives` (same-page header, exact alert snapshot); rules check labels board options and returns field hints. |
| `server/booking/advisor-options.mjs` | Optional `boardOptionIds` sets each option's `source`. |
| `server/booking/advisor-check-errors.mjs` | New. Field hints for refused checks. |
| `server/booking/rules-routes.mjs` | Same field hints on the private booking review. |
| `server/live/advisor.html`, `server/live/advisor.js` | Board button, board label, clearer no-board message. |
| `tests/advisor-board-alternatives.test.mjs` | New: selection rules, labelling, browser form, real advisor server end to end. |

## Not done

- No live GDS availability or fares. That needs TravelPlex's own Travelport or Sabre access.
- Board freshness depends on the feed: the button shows when the board was read.
- A headless browser could not be downloaded in the build sandbox, so pages were exercised with jsdom against the real servers (scripts, element ids, assets, API calls, form flow). Visual layout was not checked.
