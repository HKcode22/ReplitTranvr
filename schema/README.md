# PostgreSQL: optional PILOT-ONLY metadata schema

This branch previously ran **entirely from files**, and has no migrated schema in the current Replit database. The existing \`DATABASE_URL\` belongs to an established Replit PostgreSQL instance with unrelated app and UV022 research/collection tables. **Nothing has been written there from this pilot.**

This directory contains a **reviewable, additive draft** \`001_pilot_ml_metadata.sql\`. It proposes a distinct \`pilot_ml\` namespace with source-file provenance and model-run metadata. It intentionally **does NOT** put millions of raw BTS rows or GitHub Actions model weights in PostgreSQL. It does not alter existing \`clean\` or \`public\` tables, source rights, database roles, paid admission, retention or any production job.

## Read-only inspection in a Replit shell
Only if a \`psql\` client and the intended \`DATABASE_URL\` are available:
\`\`\`bash
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f schema/inspect_readonly.sql
\`\`\`
This query checks names only and does **not** print your database connection string, read traveler rows, or write anything. Read its output before deciding whether an isolated schema is needed.

## To install later — only after current DB privilege, backup, customer-rights and scope review
\`\`\`bash
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f schema/001_pilot_ml_metadata.sql
\`\`\`
This would be a **real write to the shared database**; it has NOT been run. The schema DDL is transactional and additive but installation requires operational review. There is no database writer/worker connected to it yet; manually installing is not a data-import pipeline. Do not run the SQL just because the file exists, and do not copy original PRE/POST tables into this namespace.

## Research data boundary
- Raw BTS source: filesystem / governed object storage; official URLs+digests in manifests.
- Model JSON+metrics: versioned artifact/registry, plus optional tiny DB metadata pointer.
- Customer consented shadow events: a future separately designed restricted storage workflow with identity/retention/actor approval; **NOT** this source/model schema, no PNR or contact data.
