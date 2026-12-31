# Checkpoint 338 — Packet B: which limits are ours, which are the provider's (Dec 31, 2026)

Purpose: answer "can we reduce the strictness of Packet B to keep more data". This sorts every limit into
three groups so nothing is loosened by mistake and nothing is kept by habit.
Nothing here changes collection. Changes that need your decision are marked **OWNER**.

## 1. Limits that come from the provider's rights (cannot be removed by us)
| Limit | Why it exists | Where it is written |
|---|---|---|
| Purchased board data is deleted 23 hours after purchase | Subscription terms. `sourceAccessSeconds` 82800 in the signed package | signed package; source deletion job |
| Redistribution, supplying data to another business: not permitted / not decided | Not ours to grant. Items 70 and 95 are your decisions | `config/phase6b/retention-policy.json` |
| Exact (unbucketed) provider values kept for training: off | Needs the provider's written yes or a plan that allows it. The licensed store exists but is not approved | `uv022_research.licensed_observation` (empty) |

## 2. Limits we set ourselves, and why each still stands
| Limit | What it protects | Can it be loosened? |
|---|---|---|
| A kept record may not contain airport, airline, flight number, time, route names (`forbidden` pattern in `server/collection/packet.mjs`) | The record must still be allowed to exist after the source is deleted. A name or exact time would let the source be rebuilt from the kept record | **No.** This is what makes keeping data legal. The same facts are kept as history numbers instead (late share of the airport, of the airline, of the route) |
| Every field must be marked `nonReconstructable` | Same reason, checked by code on every field | **No** |
| Link-only identifiers (`origin_icao`, `destination_icao`, `operating_carrier`) used to join history, never stored in the record | Lets history be looked up without the name being kept | Stays |
| Fixed list of six record inputs in the signed record, bucketed | The signed package fixes what each record holds | A new input needs a new signed package (Cycle 3). Added inputs go in the extra table instead, 170 so far, no re-signing |
| One signed record per flight and horizon | Keeps proofs simple | Stays |

## 3. Limits we set that were looser or tighter than needed
| Item | Before | Now | Status |
|---|---|---|---|
| Model training on the coarse bands and the derived counts | Written as "not decided" in `retention-policy.json` although you decided it on Dec 28 and the training code already used it | Written as **allowed** (version 2, release 133) | Done |
| Extra inputs (170) | 107 filled at least once in earlier real-flight rehearsals; 63 never | Census in checkpoint 337 | Review each unfilled one: provider does not give it, or our code does not read it |
| Aircraft history, arrivals board, inbound aircraft position | Not collected | Not in the signed Cycle 2 package | **OWNER**: Cycle 3 decision. Needs new requests, so more units |
| Actual minutes late label | Not built | Needs the outcome request to carry actual times | **OWNER**: Cycle 3 |
| Airline and route as a name inside the kept record | Not kept | Not kept | Would need the provider's yes (group 1) |

## 4. What is gained and lost per option (plain)
- Keep names out, keep history numbers: legal today, trains airline- and route-level effects through the numbers. Cannot say "this airline" in a report, only "an airline with a 20% late share".
- Keep names in the record: needs the provider's written permission. Not available now. If you want it, the next step is a question to the provider, not code.
- Collect arrivals and aircraft position: more units. The unit forecast tool (`scripts/uv022-unit-forecast.mjs`) already includes the pilot's worst case. Real numbers need Mahid's actual usage.

## 5. What "flights that pass cannot be collected later" means for this list
The board answer is a live view. A paid request at 9:45 AM tells us what the provider showed then. Asking again at
night shows a different board. So anything that has to be read at prediction time (the board, weather at that time,
the first prediction of the flight) is lost if it is not collected then. Things that only describe what happened
(actual departure, cancellation, later weather) can be added afterwards from public sources such as BTS.
That is why the order of work is: prediction-time inputs first (Cycle 3 package), outcomes and history after.
