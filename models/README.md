# Pilot model registry: where trained weights REALLY are

**This directory tracks model identity and SHA-256 references, not raw BTS source CSVs or mutable GitHub Actions download caches.** The registry is [REGISTRY.json](REGISTRY.json).

The current verified June–October retrospective training was run [#50009938787](https://github.com/HKcode22/ReplitTranvr/actions/runs/50009938787), model code SHA `71b107a9...`. We verified SHA-256 for its model.json, manifest.json and report.md and recorded them in REGISTRY.json. Those actual model weights are stored in a **temporary GitHub Actions artifact**, not a `models/` file in the Git repository. This file is a source-control index, not a permanent model store.

**To download and verify using Replit's terminal:**

    cd "$HOME/travnr-pilot"
    git pull --ff-only origin pilot
    bash scripts/download-model.sh 50009938787
    node scripts/verify-model.mjs 50009938787 \
      pilot-artifacts/runs/50009938787/model.json \
      pilot-artifacts/runs/50009938787/manifest.json

Your previous artifact at `pilot-artifacts/model.json` remains untouched. If you already used the helper for the same run, skip re-downloading and verify the existing files. This is a research baseline, not calibrated or certified for agency alerts. A newly trained 34-month artifact should be separately entered into this registry *after* actual SHA readback and evaluation; it must not inherit the old model's status.

## Completed multi-season run
[50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358) is now registered with verified model, manifest, report and source-manifest hashes. See [actual results](../reports/BTS_2024_2026_MULTISEASON.md) and [team setup](../docs/REPLIT_TEAM_SETUP.md). The model is still research-only and the artifact expires January 16, 2027 UTC. The registry is not a durable artifact store.

## Separate research candidate registry
[CANDIDATE_REGISTRY.json](CANDIDATE_REGISTRY.json) pins the real candidate JSON, parity vectors, cohort and challenger report from run 50300751124, distinct from the demo's reference registry. In pilot, `npm run candidate:example` downloads/verifies and scores the illustrative flight, abstaining on low support. This is a research CLI, not a promoted model. No raw dataset or executable pickle is downloaded. Artifact expires Jan 17, 2027; durable custody remains open.


## Safely preserved combined model-version folder identities

[Models/combined purpose and version index](combined/README.md) and [real full-Git-tree SHA duplicate audit](../docs/DUPLICATE_FILE_AUDIT.md) explain seven byte-identical original model artifact groups spread across v1/v2/v3. Each version-specific model pathname remains original and intact: identical support/T24 bytes are **not** evidence a scientific model version may be deleted. [Start at the pilot repository map](../docs/REPOSITORY_MAP.md).
