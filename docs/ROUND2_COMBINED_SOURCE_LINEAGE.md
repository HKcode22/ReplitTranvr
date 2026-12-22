# Round2 and combined V1/V2/V3 — exact original-source identity audit

Original matched Git file-object identities, not misleading filenames. [The physical Replit Round2 workspace view](../00-PILOT-WORKSPACE/06-TEAM-RESEARCH-ROUNDS/README.md) names each source role separately while preserving all original bytes and paths.

## These same-named original scripts are DIFFERENT

| Code | Git blob SHA | Actual role |
|---|---|---|
| [Original train_combined.py](../research/model-showdown/scripts/train_combined.py) | `9a3f32e54e38c79352f4b576c88b64ca66fcca54` | First combined training pipeline |
| [Round2 train_combined.py](../research/model-showdown/scripts/round2/train_combined.py) | `5a881e6d007aad27f8f40fdbb0d0218692417ec1` | Later Round2 trainer and as-of input features |
| [Original compact_lgbm.py](../research/model-showdown/scripts/compact_lgbm.py) | `61ff695e7dee365f15c1f82b084069c6d57fd17e` | First compact LightGBM parser |
| [Round2 compact_lgbm.py](../research/model-showdown/scripts/round2/compact_lgbm.py) | `ef22d60073007823ae7316ad20faa7b3e3c14c8d` | Later model-format source |

The duplicated filenames are **not identical Git objects** and deleting one could destroy independent scientific provenance and reproducibility.

## Three distinct saved model generations

| Bundle | Git SHA of original manifest | Role |
|---|---|---|
| [V1](../models/combined/v1/manifest.json) | `672ebc0c6ecaf9332921e135a6abc8d8d3c17c2b` | Original Oct 2025–Aug 2026 fit, Sep calibration and sealed October baseline |
| [V2](../models/combined/v2/manifest.json) | `7004ae6ee9ebe80add1c469d7004c5c3d1faf626` | Additional Round2 input features; April/June comparison |
| [V3](../models/combined/v3/manifest.json) | `bc04b866760de8fd17410814cc9c93d1c8c5998d` | New as-of inbound aircraft at T−2/T−6; intentionally reuses V2 T−24 fitted components |

**Exactly identical content:** seven Git SHA groups across the saved version folders represent eight additional byte-identical original paths. These include shared support data and six pairs of V2/V3 T−24 models and metadata. Preserve both path references: the V3 manifest intentionally points to the previously fitted V2-era T−24 components.

## The three similar Round2 paths are NOT one folder

- [`research/model-showdown/round2/`](../research/model-showdown/round2/README.md) = research notes, original FAA event/plan Parquet, and graded experiment results.
- [`research/model-showdown/scripts/round2/`](../research/model-showdown/scripts/round2/train_combined.py) = second-generation actual Python feature creation and model-fitting scripts.
- [`research/model-showdown/results/dev-rounds/`](../research/model-showdown/results/dev-rounds/README.md) = earlier independent development tries, not the April/June sealed evidence.
- [`research/model-showdown/round2/results/sealed-apr-jun-2026/`](../research/model-showdown/round2/results/sealed-apr-jun-2026/README.md) and [sealed V3](../research/model-showdown/round2/results/sealed-v3-apr-jun-2026/README.md) = later original evaluated research versions.

Run `npm run repo:rounds` to check original Git object hashes, all three manifests, T−2/T−6/T−24 target files, and deliberate V3 T−24 reuse. No source copy, file deletion, payment, model training or deployment.

**Research-only:** these older evaluated models are not independently proven customer-ready T−2 predictions, original airline-issued flight source snapshots or a signed TravelPlex commercial integration.


**Verified CI:** [#50992145902 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50992145902) — 458/458 Node tests including all original model family manifest/SHA assertions, no deletions or renamed sources, all 63 navigable symlinks intact. It audits existing saved research, does not train a new model.
