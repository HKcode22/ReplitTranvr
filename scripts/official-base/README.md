# Base feature code of the official combined model

Unchanged copies from branch `claude/trained-disruption-model-v2-old`, commit `635908fd16e365cf0ad96ee411c19e6ec34cd373`, folder `ml/disruption-model/`.
`scripts/combined-history/build_features.py` loads `train_horizon_v3.py` to build the official model's inputs; until now that
code was not on pilot (audit finding M-D). Kept so the official model can be checked and compared. Do not edit.

| File | Git blob |
|---|---|
| taf_fetch.py | `bab397df0ab807d20d2ef231c56b71a377b9b5f6` |
| train_horizon.py | `c8238096761b92bde1882e7fc893d6ea722264ef` |
| train_horizon_v3.py | `05edbc560dcd6f8c37614728c3c9f246d5b2f2c4` |
| train_model.py | `52eaf0a9d9e0658784874ca34f96f343d44d943d` |
| weather_fetch.py | `9b81d5b0d7c823774d83bc9c55bb879135692001` |
