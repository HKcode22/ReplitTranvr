# X81 runnable cancellation model (research candidate)

From run 53136332423. Inputs: schedule, earlier six-hub departure statuses and the usual inbound flight. No weather or
FAA. Fit January-April 2025, mapped May-June, graded July-December 2025 against a schedule-only reference; it met the
Brier rule in both periods. Without live status it falls back to the schedule-only reference. The only change after
training is the "featureSet" label in model.json. Not qualified on a live feed and not for customers.
