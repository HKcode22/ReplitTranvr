# UV022 checkpoint 333: deployed state, checklist title, BTS codes (2026-12-31)

Read at 05:09 Pacific, release 129 (`988638dba`): the clock pin matched the branch head and the
latest 30 runs on the branch had all succeeded. No paid request has been made; the first is today
at 3:45 PM Pacific, so nothing here says a flight has been collected.

## Changed
- The checklist is now titled "production operation and remaining work" and says that no open item
  blocks deployment. All 157 numbers, their states and the counts are unchanged.
- BTS reader (items 59, 64): it is keyed by BTS codes (JFK, AA) while records carry ICAO codes
  (KJFK, AAL), so joined as it was it would have matched nothing. `flightRates()` translates
  K-prefix airports and the US reporting carriers. Anything else stays missing.

## Not done, and why
- Collection does not use the BTS reader. It still needs a real monthly file (a download that needs
  your approval), BTS reuse terms (their policy pages refused automated reading), a table and an
  approved registry file.
- Alaska, Hawaii and territory airports are not translated; the airport reference holds no IATA code.
