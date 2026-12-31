# Checkpoint 328 (2026-12-31 UTC): database changes in, role check updated

- Owner applied V0132 and read it back (no `T-24h` exclusion left). The witness login already had all six
  read rights.
- Release 122 passed CI and stopped at the role refresh: the attestation login's function had a new
  fingerprint. The clock stayed on release 121, so it deferred jobs until release 123.
- Release 123: expects V0132's fingerprint (that change only); a held database login now says which step
  failed; the rehearsal signs a 6-hour record on a flight that also holds 24-hour and 90-minute records.
