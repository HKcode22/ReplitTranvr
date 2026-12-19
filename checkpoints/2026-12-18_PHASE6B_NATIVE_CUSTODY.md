# December 18 Pacific — native Packet B and POST custody verification

Baseline cdf65a79b92c9426cfb47c39c50eb8e02504f073: [CI 50448961949](https://github.com/HKcode22/ReplitTranvr/actions/runs/50448961949) passed all four jobs (155662495070, 155662495250, 155662495258, 155662495356). Independent PRE capacity and enrollment tests verified on exact candidate; not actual deployment.

Phase 5B S014/S039/S040, Phase 6B §1, Packet A/B and F007/F048: extend the staged native signed archive path, not a separate publisher. Single and batch use one copied exact selector/wire before asynchronous writes. Retain original independent signature checks, database clock/expiry, restricted reader and publisher, atomic POST recovery fence, and no-repeat INSERT.

Complete-main CI now runs original real PG16 archive tests using the existing main POST workflow's disposable local database setup. This is a CI-only service, not production infrastructure or a new job. Exact original fixture already covers restricted PRE/POST publication, standalone receipt signatures, retention and unknown acknowledgements. Reconcile the original expected error with the staged implementation: unknown COMMIT is positive only on exact independent readback; writer remains quarantined. New tests require unknown when independent reader unavailable and preserve the original wire under caller mutation. Retain all other original assertions. The genuine PostgreSQL fixture is still synthetic scientific data, not real source acceptance.

Candidate CI pending. [Remaining-work audit](2026-12-18_PHASE6B_REMAINING_WORK.md): native custody is advanced; actual protected signer execution, physical outcomes, 16-source feature evidence and adoption remain open. No new secrets, Replit steps, live schema, provider or paid changes.
