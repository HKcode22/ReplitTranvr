# Who reviews, and how credentials and backups are handled

Adopted 2026-12-28 by an AI agent under the owner's delegation. The owner may replace any part.

## Review
The signing keys are separate from each other and all held by the owner. Review texts in this
folder were drafted by AI agents and adopted under the owner's delegation. That is the accepted
arrangement. None of it is an independent human signature or a permission from the provider.

## Backups
Point-in-time recovery, 7 days, scheduled backups off: read back by the owner and reviewed on
2026-11-19 as incidental recovery copies under section 5.8 of the provider's terms. Recovery only;
never a source of research data. After any restore, expired source rows are deleted again before
use. Not re-read from the database console since.

## Database logins
Held only as GitHub protected-environment secrets. Change them between cycles, and at once if one
may have been exposed: set the new password in the existing database, update the matching secret,
then run the read-only actor audit before the next request. Never paste a password into chat, a
file or a log.
