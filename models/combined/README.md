# Preserved original combined-model versions

**Original combined model weights remain in this folder.** Read the [actual first-generation trainer](../../scripts/combined-history/train_combined.py), [distinct Round2 trainer](../../scripts/combined-round2/train_combined.py) and [original source identity audit](../../docs/ROUND2_COMBINED_SOURCE_LINEAGE.md). No saved model version or manifest has been deleted.

Do not delete or merge [v1/](v1/), [v2/](v2/) or [v3/](v3/). All three have different historical scientific roles and may include identical original support/model blobs referenced by *different* version-specific manifests.

[Full exact Git object SHA duplicates](../../docs/DUPLICATE_FILE_AUDIT.md) and [model registry](../README.md). No model weights or manifests changed during organization.


[Exact first vs second generation trainer Git SHA and V1/V2/V3 fitted model source history](../../docs/ROUND2_COMBINED_SOURCE_LINEAGE.md) can also be reverified using `npm run repo:rounds` without any model movement or training.
