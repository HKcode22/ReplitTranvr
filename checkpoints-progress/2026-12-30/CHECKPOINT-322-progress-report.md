# Checkpoint 322: saved model and scoring, airport clock exposure closed

December 30, 2026. Provider requests: none. Production writes by the agent: none.

- The training program now saves the fitted model as plain JSON (no pickle), bound to the dataset
  fingerprint and named by its own hash. `score` reloads it and gives no score to a 90-minute or 24-hour
  record, or to one with fewer inputs than 99 in 100 training records had. Ten tests on made-up rows.
  No model has been fitted on real data.
- The 20 airports either cycle can draw are in no place that changed its clock rules in 2026, and none is
  in Chile. Checklist 156 and 157 closed: 97 of 157.
- Small losses: every missed record is counted in the daily report; an email is sent only when more than
  half are lost. To be tightened from the first week's real share.
- Release 115's database chain, run 52760973092, passed all six jobs. Release 116 is live.
