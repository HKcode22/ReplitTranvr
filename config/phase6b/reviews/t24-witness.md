# The 24-hour witness step

Adopted 2026-12-31 by an AI agent under the owner's instruction of 2026-12-30 (Pacific) to have 24-hour
records running before 2027-01-02. This is a technical review, not an independent human signature. It
takes effect through a cycle package built with `t24Records.enabled` on.

A 24-hour record counts only when a second database login, which can read the record and add one witness
row and nothing else, reads the committed record back before its cutoff and writes that row. It cannot
change or delete the record, the source rows or an earlier witness. A record without a witness is kept as
not witnessed and is never used as a 24-hour observation. A missed or failed witness does not affect the
6-hour or 90-minute record of the same flight.
