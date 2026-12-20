# What others sell and publish on delay prediction, and build vs buy (round 2)

## Products

| Product | What it sells | Published accuracy |
|---|---|---|
| FlightAware Foresight (AeroAPI, Firehose) | Predicted runway and gate times, taxi-out, ETA for airlines and airports. Sales contact only. | No delay or cancellation probabilities, no accuracy numbers on their public pages. |
| Cirium | Flight status, on-time history, schedules, AI assistants. | No public delay-prediction accuracy. |
| OAG | Schedules and status data. | No public delay-prediction accuracy. |
| Google Flights | Shows a delay note only when it is at least 80% confident. | No hit rate published. |
| Flighty (consumer app, about $48 a year) | Tracks the inbound plane and FAA airspace notices, alerts up to 6 hours before the airline. | Says "over 95% accurate" without saying what is measured. |

None of these sells a per-flight cancellation or delay probability with a published, checkable accuracy that a travel agency could plug in. FlightAware and Cirium sell the raw live feeds (inbound plane, actual times, gates) that our model already uses through AeroDataBox at a fraction of the price.

## Papers

| Paper | Claim | Why it doesn't transfer |
|---|---|---|
| FlightSense, arXiv 2605.07364 | AUC 0.879 | Random train/test split, daily weather that includes hours after departure, prior-leg timing not checked as of prediction time. |
| arXiv 2601.00875 (36 h ahead) | Precision 0.66, recall 0.46 for delayed flights | Different label and base rate; no as-of check published. |
| arXiv 2512.08197 (delay absorption) | AUC 0.898, 89.2% precision in the abstract | Uses the previous leg's actual delay and actual turn time, random 5-fold split, and its tables disagree with its abstract. The useful idea, schedule padding, is in our round-2 tries as an input known in advance. |

Rule of thumb from reading them: any paper above AUC 0.85 for delays hours ahead uses information that a live system would not have yet, or a random split that lets the same day leak into training.

## Build vs buy

Build. Nobody sells the score we need with a published accuracy, and the data the strongest products use (inbound plane, FAA programs, weather, airport boards) is what we already pull or can pull from free FAA and NOAA sources plus AeroDataBox. Buying a richer live feed (FlightAware AeroAPI or Cirium) is worth revisiting only if the AeroDataBox live test shows missing or late plane assignments.
