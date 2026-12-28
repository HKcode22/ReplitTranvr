# NOAA weather reports: content use

Adopted 2026-12-27 under the owner's delegated approval of pre-deployment decisions.

- Source: aviationweather.gov (NOAA / US National Weather Service) METAR and TAF JSON. No key, no charge.
- US government works are not subject to US copyright (17 U.S.C. 105). Reports from other
  countries' stations reach NOAA through the WMO international exchange of aviation weather.
- Kept: the raw report bytes, on the data branch `uv022-weather`, with the time they were fetched.
  They contain no AeroDataBox content and nothing about any flight.
- Used: only the four weather features the stored field rules already allow, and only when the
  report was saved before the record was issued. A missing report leaves the field missing.
- Not used: destination forecasts (the destination is provider content, so it is not looked up).
- Undo: delete the capture step from the record job. Records are then issued without weather.
