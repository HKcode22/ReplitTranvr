# S279 - AUTO-1g scope decision (Dec 26 UTC)
Four reviewed migration builders hard-code namespaces {1,2} and pin hashes. Retrofitting them now would
change reviewed, PG16-rehearsed Cycle 2 artifacts hours before their final hashes exist. Decision: leave them
untouched; build the generalization later as an additive migration (insert-only per-namespace pin table written by the
owner-role rollover job), rehearsed on PG16 CI, before Cycle 2 ends. Local Postgres here is v14 (CI is PG16), so
rehearsal stays in CI.
