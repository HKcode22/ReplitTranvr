# The 24-hour witness step (draft, not in use)

Status: draft. It takes effect only when `t24Records.enabled` is turned on in
`config/phase6b/pre-capture.json` and a cycle package is built from it, which needs the owner's yes.

A 24-hour record counts only when a second database login, which can read the record and add one witness
row and nothing else, reads the committed record back before its cutoff and writes that row. It cannot
change or delete the record, the source rows or an earlier witness. A record without a witness is kept as
not witnessed and is never used as a 24-hour observation. A missed or failed witness does not affect the
6-hour or 90-minute record of the same flight.
