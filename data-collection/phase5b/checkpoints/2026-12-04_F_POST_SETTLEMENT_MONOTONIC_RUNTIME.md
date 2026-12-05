# December 4 — F033/F042/F048 conditional settlement clock continuity

Exact predecessor `096bc85bda2be2a45849f9e426c961331b9b97c5`: all 29 pull-request workflows completed successfully. Existing real PG16 PRE-to-POST planning and separately exercised post-watermark settlement are retained.

Shared conditional settlement now enforces monotonic independently observed clocks across initial read, read completion, writer admission, pre-COMMIT check and final readback. Standalone uses the latest verified original POST observation as the lower bound. Existing queries reused; no additional production round trips, migration, policy, secrets, provider or workflow.

T215 disposable PG16 regression injects regressed clock evidence at the adapter boundary before initial read, at read completion and after actual INSERT before COMMIT; each must refuse and leave no durable row. Normal verified settlement and duplicate read-only reconciliation remain. New candidate tests pending; no engineering closure claim before exact CI. Wider T24 witness and real same-original post-watermark acceptance remain separate. No paid authorization or gate reopening.
