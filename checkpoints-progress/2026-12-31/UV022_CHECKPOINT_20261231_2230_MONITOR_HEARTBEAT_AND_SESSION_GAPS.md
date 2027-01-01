# UV022 independent checkpoint — December 31, approximately 10:30 PM Pacific

Parent 45d853e6c3379f5ab92c9bba8403b5b5cce0509a; existing scratch release e70f04b61dd34f082592aadf0cced1e1c378f1b6; observed live ec1eb13b990a1963882d4508ea3494a676ce7afb. No branch ref or code pin moved, no provider/SQL/STOP/retention mutation.

## New production evidence

- Root 53100675661 succeeded; source batch 53100694708 and branch retention 53100694750 succeeded. Later-record producer 53099659818 cancelled, new 53100694868 started. 53100694913 PREPARE, 53100694783 PRE and 53100694769 attestation were pending at last read. These do not establish permanent scientific loss.
- Workflow has mode-scoped concurrency with cancel-in-progress false. Pending runs can be replaced; cancellation count, longest real uncovered interval, first/last tick and exact eligible-cutoff reconciliation still needed. Existing scratch 30-minute session candidate can exit after five consecutive failures. Longer configured session is not proof of 30 minutes of actual coverage. Preserve all one-use and no-replay guards; do not blindly retry uncertain writes.

## Implemented F071 follow-up

Heartbeat now requires a named completed success/failure run with valid start/update chronology and recent completion; queued, cancelled, unrelated, stale, malformed and future observations cannot satisfy it. No history inside an expected collection window alarms rather than quietly clearing. This conservative policy may alert at a fresh startup; a trusted activation clock/grace is a future repair, not inferred from arbitrary workflow titles. A failed run is a heartbeat only, separately alarmed, not proof of healthy measurement. GitHub updated_at is a proxy for completion, not a scientific clock; job-level completion and rerun provenance should be independently checked. Twelve isolated Node22.16.0 tests executed with 12 pass and 0 fail. Integrated repository CI not run. Previous bounded pagination candidate retained. Late completion outside the creation-time scan, missed minute-window scheduling, deduplication and actual production delivery remain open.

## Acceptance

Checklist items 168,170,171 extended; F071 and F063 evidence added with manifest integrity hash updated. No closed items changed. Integrate with existing safe-window release, not by force push or moving live executable pin while collecting. Reconcile 22 overdue records separately under item 164. No new branch or gate.
