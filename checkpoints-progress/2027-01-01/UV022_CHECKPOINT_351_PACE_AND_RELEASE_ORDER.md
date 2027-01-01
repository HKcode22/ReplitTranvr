# Checkpoint 351: worker pace and release order

Written January 1, 2027, about 3:55 AM Pacific, after the 3:39 AM re-audit.

## The audit was right about the slowdown
An idle record-worker attempt takes about 5 seconds (35 seconds between attempts at a 30-second pace). With the
2-minute pause of checkpoint 349, one pause plus one attempt used about 125 of the 180 seconds in a writing
window. The slowdown is removed: a session keeps its 30-second pace through failures and still hands over after
11 minutes of unbroken failure. Replaying writes is still impossible: an uncertain write is never redone.
A live fault-injection measurement has not been made; the tests use a simulated clock.

## Why releases broke workers
The release script set the POST approval to the new commit BEFORE about 20 minutes of checks. A worker on the
old commit that started during them (queued runs read secrets when they start) was refused. The approval now
moves together with the relay pin, and workers still queued on the old version are cancelled (they have run
nothing). Running workers are not cancelled. Proven only when a release shows no such failure.

## Read at 3:45 AM
Failed runs since 2:45 AM: three at 2:48 AM on e92e24bd (the overlap above) and the 3:38 AM alarm for the
earlier audit. None on ddbcf435 otherwise. Attestation failure the audit saw at 3:27 AM: one of the three.
