# Which departure time fixes a flight's cutoffs

Adopted 2026-12-27 by an AI agent under the owner's written delegation of that day.

- The value is `departure.scheduledTime.utc` in the original provider response that
  listed the flight.
- It is frozen when that response is stored. A later schedule change does not move
  the cutoff. It is recorded as an outcome.
- It is a scheduled time. It is not an observed gate-out or wheels-off time.
- T-6h and T-90m cutoffs are this value minus 6 hours and 90 minutes.
