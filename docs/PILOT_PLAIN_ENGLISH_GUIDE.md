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
| Would a different kind of model help? (X18–X21) | Not clearly. Nothing beat the current one by the rule set beforehand |
| Do delays earlier in the day help? (X26, X28) | Yes, for long delays or cancellations, even if the status news is 4 hours old. It needs a live flight-status feed we do not have yet. My first version (X26) accidentally used some future information for cancellations; X28 removed it |

| Does knowing the incoming flight is late help? (X23, X46) | Yes, a lot for long delays. The realistic version (X46) uses the flight that usually brings the plane, not hindsight |
| Do weather forecasts give earlier warning? (X30) | Somewhat, at about 6 hours ahead. Not clearly at 2.5 or 24 hours |
| Can the helpful pieces be put in one saved model? (X47) | Yes. For long delays or cancellations it catches 17% to 27% more, if flight status is fresh |
| Does it still work counting every flight, as live data would? (X56) | Yes, slightly better: 20% to 31% more caught |
| Can some alerts come earlier? (X31) | Yes: about a quarter of catches can be early, for about 2% fewer caught |
| Can we warn 6.5 hours ahead? (X59) | Better than before: forecasts and live status together catch 13% to 17% more serious delays at that distance |
| How fresh must flight status be? (X61) | Fresher is better; even 90 minutes old still helps |
| Are the labels right? (X33, X34) | Yes |

## A model and an experiment are different things
A **model** is the thing that makes a prediction. An **experiment** (the "X" numbers) is one test of a question, such
as "does adding this information help?".

## Running now
| Experiment | Question |
|---|---|
| X52 | Does it work at every US airport, including Hawaii? Does more history help? |
| X63 | If the model says 30%, does it happen 30% of the time? |
| X71 | Save the best version, with forecasts |

## What none of this can tell us yet
It is all history. We do not know when each weather or FAA message would really have reached us, we have no real
TravelPlex itineraries, and no model has been tried live. Only a trial running forward in time can show that.
