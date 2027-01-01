# UV022 independent checkpoint — Dec 31 Pacific: bounded PRE roster reason evidence

Parent 7e700f79978b21996c41faa8fd28203cf588208e; observed live ec1eb13b990a1963882d4508ea3494a676ce7afb, existing candidate e70f04b61dd34f082592aadf0cced1e1c378f1b6. Current candidate CI 53100244370 was in progress at read. No production branch/pin, SQL, provider, retention or signing mutations.

## Defect and fix

server/collection/receipt.mjs validatedRosterReconciliationCodes refuses any string over 384 characters. mergeRosterReconciliationCodes previously unions valid prior/selection reason labels, status/counters, and up to eight shard labels of 46 characters each without enforcing that limit. Eight such shard codes plus HELD_DOMAIN and HELD_SHARDS exceed the limit, so the validator rejects all reasons. This is reproducible from exact source; it is not evidence the defect caused the 22 overdue records.

Bound final output to existing 384-character contract: retain all fixed reasons; add SHARD_CODES_TRUNCATED when bounding; include sorted shard reasons while they fit. Existing ordinary strings unchanged. Deterministic, no raw errors, source data or identifiers emitted. Existing signed roster, native cutoff, custody, no-replay and rights checks untouched. Marker matches the existing allowed shard label grammar; no contract expansion beyond fixed label set.

## Executed verification

Local node --test isolated reproduction: 7 tests, 7 pass, 0 fail. Reproduced overlong rejection; bounded result validates, fixed status retention, unchanged short case, deterministic ordering, empty result, repeat merge validity. Added repository integration regression invoking actual merge and validate functions, covering full prior/status/counter detail and repeat merge. Repository CI not run; production acceptance pending.

## Scientific follow-up

Live 53100675661 wake, 53100694708 source batch, 53100694750 retention success; 53098610556 PRE and 53098610473 later producer success. Later wave PREPARE/PRE pending, producer/attestation in progress. Success is not proof of recovered cutoff records. Existing item 164 remains open for the 22 overdue records. Also observed readDayCounts converts null empty-answer aggregates to zero, and readLabelCounts counts all derived bundles without cycle predicate; confirm real schema and role grants, fix under existing 167/175 rather than create new gates. No binary closure. Integrate this commit with preceding candidate chain through reviewed release and exact CI.
