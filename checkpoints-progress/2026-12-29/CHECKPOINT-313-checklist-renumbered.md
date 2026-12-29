# Checkpoint 313: checklist renumbered, two monitoring gaps closed (2026-12-29)

- Checklist: 106 numbered items. Items 91 to 106 added; the former section 12 (`U4.01` to `U4.52`,
  commit `cc89758d`) folded into numbered items, with a table of where each went. Each section now
  separates what can be done before the first paid request from what cannot.
- Daily report: counts records that have their extra inputs stored, and raises the alarm when fewer
  than half of at least 20 recent records do. Unit tested; no production count yet.
- Phase 7B export: counts every registered extra input by horizon, including ones that never arrived.
- Feature dictionary: 11 of the 50 proposals marked as collected as extra inputs; disposition of the
  extra inputs written by source.
- No schema change, no provider units, no signed file changed.
