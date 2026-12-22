# Actual byte-identical tracked file audit — no deletion

Baseline original SHA: 357e9633533a48f19f60b905889635b9fafc0e70. The untouched tree contains 1136 tracked files, 7 exact Git blob groups and 8 additional paths with byte-identical content. All exact duplicates are saved original combined-model version artifacts. **SHA equality is not permission to delete a version-specific model path.**

Similar filenames with different SHA (including separate live/booking store.mjs or teammate research scripts) are distinct and are retained.

## Exact matching source SHA objects

### Git blob 5b9f61c22716d0eeaea57db5416344012dc5cc26

- [models/combined/v1/support.json.gz](../models/combined/v1/support.json.gz)
- [models/combined/v2/support.json.gz](../models/combined/v2/support.json.gz)
- [models/combined/v3/support.json.gz](../models/combined/v3/support.json.gz)

### Git blob 7b53093a19bfb45f02290966b0d0ceec47110917

- [models/combined/v2/h24_cancel_c24v2.meta.json.gz](../models/combined/v2/h24_cancel_c24v2.meta.json.gz)
- [models/combined/v3/h24_cancel_c24v2.meta.json.gz](../models/combined/v3/h24_cancel_c24v2.meta.json.gz)

### Git blob a1f1fb606e9af3679df6ab090a11ac1d9e274fe8

- [models/combined/v2/h24_cancel_c24v2.model.json.gz](../models/combined/v2/h24_cancel_c24v2.model.json.gz)
- [models/combined/v3/h24_cancel_c24v2.model.json.gz](../models/combined/v3/h24_cancel_c24v2.model.json.gz)

### Git blob 987d3bae6a5ec003b309e47d21f6c6ef6a858e49

- [models/combined/v2/h24_dot_c24v2.meta.json.gz](../models/combined/v2/h24_dot_c24v2.meta.json.gz)
- [models/combined/v3/h24_dot_c24v2.meta.json.gz](../models/combined/v3/h24_dot_c24v2.meta.json.gz)

### Git blob 46a49b77300f88e9f10dc81d11e64a6d59a691b1

- [models/combined/v2/h24_dot_c24v2.model.json.gz](../models/combined/v2/h24_dot_c24v2.model.json.gz)
- [models/combined/v3/h24_dot_c24v2.model.json.gz](../models/combined/v3/h24_dot_c24v2.model.json.gz)

### Git blob 087efdc80e3b53d4504f39775fa339e09c1cda3d

- [models/combined/v2/h24_material_c24v2.meta.json.gz](../models/combined/v2/h24_material_c24v2.meta.json.gz)
- [models/combined/v3/h24_material_c24v2.meta.json.gz](../models/combined/v3/h24_material_c24v2.meta.json.gz)

### Git blob 7966729a646cade6b1cb796f2599f4aa586e19a9

- [models/combined/v2/h24_material_c24v2.model.json.gz](../models/combined/v2/h24_material_c24v2.model.json.gz)
- [models/combined/v3/h24_material_c24v2.model.json.gz](../models/combined/v3/h24_material_c24v2.model.json.gz)

## Safe organization policy

Physical moves delete old tracked paths; copying everything into new folders would make more duplicates. Instead use [the repository map](REPOSITORY_MAP.md), folder-specific README shelves and read-only npm run repo:audit to inspect current exact object groups, original link integrity and first-parent no-delete/rename policy. All original checkpoints, models, CI workflows, links and code remain untouched.



## Resolve nested `round2` / `combined` confusion without copying model weights

The [new Replit-organized Round-2/team workspace](../00-PILOT-WORKSPACE/06-TEAM-RESEARCH-ROUNDS/README.md) distinguishes original notes/data/results in `research/model-showdown/round2/` from actual Python source code in `research/model-showdown/scripts/round2/`, older developer rounds and the three saved combined model-generation folders. These are **symbolic links**, not duplicate source content. Distinct identically named training scripts have different Git content objects. All original files remain intact.
