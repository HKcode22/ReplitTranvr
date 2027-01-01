# The pilot models in plain English

## The basic words
- **Model:** the program that makes a prediction, such as "this flight has a 12% chance of a long delay or cancellation". It learns from past flights. The two main kinds used here are **CatBoost** and **LightGBM**.
- **Experiment (the "X" numbers):** one question we test. An experiment usually trains several models and compares them.
- **Feature / input:** a fact given to the model before the flight, such as airline, airport, hour, weather, or FAA notices.
- **Training, calibration, test:** the model learns on January to April 2025, its percentages are adjusted on May and June, and it is graded on later months it never learned from.
- **Brier score:** how far the predicted percentages are from what happened. Lower is better.
- **Captures at 10%:** if an advisor can only check one flight in ten, how many of the real disruptions are among those checked. Higher is better.
- **Interval:** the likely range of a difference. If the range includes zero, we cannot say there is a difference.
- **Leakage:** the model accidentally seeing the answer. It makes a model look good in testing and fail in real life.

## The two things being predicted
- **Cancellation:** the flight is cancelled.
- **Material60:** cancelled, or departs 60 minutes or more late.

## What has been asked and answered
| Experiment | Question | Answer |
|---|---|---|
| X6 | Is a "ranking" model better at ordering flights? | No, not overall |
| X7 | Does training with deliberately hidden data help? | No |
| X9, X11 | Use a ranking model only when a feed is down? | Holds for Material60 only, on one period |
| X10 | Do different CatBoost settings help? | No |
| X12, X13 | Blend two models, then recheck on Nov-Dec | Mostly did not hold up |

These used FAA inputs only, without weather. The runs below fix that.

## Answered on January 1
| Question | Answer |
|---|---|
| Is the data clean? (D1) | No duplicates or impossible values. Destination weather is missing for about 9 flights in 10 |
| Is the model cheating? (D2) | No sign of it: trained on scrambled answers, it does no better than chance |
| Does weather help? (X14) | Yes for long delays or cancellations; unclear for cancellations alone |
| Can we warn earlier? (X17) | Accuracy fades fast. At 10% review, serious disruptions caught: 26% at 2.5 hours, 19% at 6 hours, 18% at 24 hours, about what the timetable alone gives |
| Does more data help? (X16) | Not more of the same data |

## Running now
| Experiment | Question |
|---|---|
| D1 | Is the data good: duplicates, gaps, impossible values, changes over the year? |
| D2 | Is the model cheating? It is trained on scrambled answers and should then do no better than chance |
| X14 | Does weather help, on top of schedule and FAA information? |
| X16 | Does more, or newer, training data help? |
| X17 | How much accuracy is lost when warning 6 or 24 hours ahead instead of about 2.5? |
| X18 | Do other kinds of model do better? |
| X19 | Do other settings do better, including extra weight on rare disruptions? |
| X20 | Do airport traffic and a route's past disruption record help? |
| X21 (and X15) | Are the percentages honest, and where is the model weakest (airport, airline, weather)? |

## What none of this can tell us yet
It is all history. We do not know when each weather or FAA message would really have reached us, we have no real
TravelPlex itineraries, and no model has been tried live. Only a trial running forward in time can show that.
