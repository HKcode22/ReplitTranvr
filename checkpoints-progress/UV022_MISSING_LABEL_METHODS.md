# Missing labels: the methods, in plain words

A **label** is the answer a model learns to predict. Some records will have inputs but no label.

| Method | Idea | When it helps | Main risk | Cycle 2 |
|---|---|---|---|---|
| Use labelled rows only | drop the rest | labels go missing at random | they usually do not, so results lean | baseline |
| Report the bounds | score as if all missing were positive, then all negative | always; shows how much is unknown | wide when much is missing | **built** |
| Inverse probability weighting | a model predicts which rows get a label; rare kinds count for more | missingness explained by the inputs | cannot fix causes you did not record | **built** |
| Multiple imputation | fill labels several ways, fit each, combine | same assumption as weighting | filled labels look like real ones | no |
| Self-training (semi-supervised) | train on labelled rows, label confident unlabelled ones, retrain | many more unlabelled than labelled rows | repeats the model's own mistakes | later, after counts |
| Label spreading (semi-supervised) | similar records share labels | similar inputs really mean similar outcomes | same | later |
| Positive-unlabelled learning | treat unlabelled as unknown, not negative | only one class is ever confirmed | needs an assumption about which positives are seen | only if it happens |
| Self-supervised pre-training | learn from inputs alone (predict a hidden input), then fit labels | very large unlabelled sets | little gain on small tables | unlikely |
| Unsupervised (clusters, odd-record detection) | group records with no labels | exploring, and making new inputs | a cluster is not a label | later, as inputs |
| Feature engineering | build better inputs (rates, hour of day, "was missing" flags) | every method above | using something not known at prediction time | ongoing |

Rules: filled or guessed labels are never used to score a model; the test rows stay untouched; a cancelled
flight is never counted as on time. Nothing here changes what must be collected, as long as the reason a
record got no label is stored (the table is installed and fills after launch).
