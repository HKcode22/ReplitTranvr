# Checkpoint 307: released 5dcb8980; a correction about weather

2026-12-28.

- Released `5dcb898094dbcddff35c12897659837c03d5f632` to `phase6b/uv022-clean-restart`: offline
  suite green on that commit, pins and role plan moved, actor audit 9 role matches and 6
  restricted sessions. Register entry appended.
- **Correction to checkpoints 305 and 306.** The saved weather files cannot be joined to kept
  rows: rows hold no airport and no time of day. Weather reaches a row only through the signed
  field proof, which needs new signed rules. Cycle 2 rows do not carry it.
- The matching job now logs how many records got a label or why not, counts only.
- Capacity: the record job repeats every 30 s inside a session and takes up to 16 flights a
  pass; a flight can be claimed for the last 3 minutes before its cutoff.
