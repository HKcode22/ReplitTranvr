# UV022 checkpoint 334: what was asked, what is built, what is proven (2026-12-31, 6 AM Pacific)

Replaces the shorter first draft of this report. Companion reports:
[335: stage by stage, and where each thing lands in your database](UV022_CHECKPOINT_335_STAGE_BY_STAGE_AND_WHERE_TO_LOOK.md),
[336: every input, with range and meaning](UV022_CHECKPOINT_336_EVERY_INPUT_AND_TABLE.md).
The queries to paste are in [`checkpoints-progress/UV022_OWNER_DATA_CHECK.sql`](../UV022_OWNER_DATA_CHECK.sql).

## 1. The plain answer

| Question | Answer |
|---|---|
| Is the collection chain built and automated? | **Yes.** Wake, draw, plan, request, derive, prove, attest, outcome, label, delete, dataset. Every job is wired to the backup clock. |
| Was each stage tested against a real database? | **Yes**, on throwaway PostgreSQL, many times (the "later chain" tests: 3 horizons, a 32 and a 96 flight load, a labelled bundle, a dying-source case). |
| Was it tested on real provider flights? | **Yes, for the 6-hour path.** Real AeroDataBox responses, a throwaway database, 4 to 6 units each: runs 52534112487 and 52654298230 (Dec 29), 52691469169 and the label runs 52679459910, 52679850457, 52691469192 (Dec 30). |
| Has anything run on your **production** database with a real flight? | **No.** Production has had roles audited, the day drawn, two days published and many "nothing due" runs. The first paid request is today, 3:45 PM Pacific. |
| Is every item in the governing documents built? | **No.** 51 checklist items are open. Section 4 lists each one that changes what data you get. |
| Can I promise it works in production? | **No.** I can say the parts have each worked in tests, and that the old failure causes are individually guarded (section 6). The first real days decide it. |

### A correction to what I told you earlier
You said real paid flights already went through. You are right: real flights from the provider were used
on Dec 29 and 30, and they did **not** show the preservation problems of UV001 to UV020: 57 and 74
records written and proven before their cutoffs, 100% of proofs stored, attestation 1 of 1, outcome
request captured and processed, matched labels. I wrongly said "no real flight has gone through". What is
true is narrower: those runs wrote into a database that was thrown away when the test ended. **Production's
own tables are empty of Cycle 2 flights.** What the tests did not cover: the 24-hour path on real flights
(switched on after them), the production logins, the real clock and the real timing.
A new real-flight rehearsal of all three horizons is requested with release 132; results go in checkpoint 337.

## 2. Why it is deployed before everything is finished
Flights that pass cannot be collected afterwards: the provider's board is a live view, and a paid request
is never repeated. Every day of delay is a day of data lost for good, and the signed calendar's dates are
fixed. So the rule used was: deploy when the collection chain, its guards and its alarms are in place;
carry the rest as open items that can be added without losing earlier days. That rule is right for items
that only add later (a model, Cycle 3). It is wrong for items that must be present **at the moment a
record is made** (section 4 marks which).

## 3. What each plan document asked for, against what exists

| Governing requirement | Built | Evidence level | Open |
|---|---|---|---|
| 31 run days, 20 train / 5 validation / 6 test, fixed calendar, no hard-coded dates | yes | production (calendar switched on, days published) | none |
| Three horizons (24 h, 6 h, 90 min) | yes | 6 h and 90 min: real-flight rehearsal. 24 h: database tests only | first real 24 h record |
| Record written and proven before its cutoff | yes | rehearsal: all proofs stored | first production cutoff |
| Source data deleted within 7 days; record survives | yes (23 h) | database tests, blanking tests | first real deletion |
| Derive everything **before** deletion | yes by design (section 5) | database tests | confirm on first day |
| Label for the 6-hour record | yes: "provider moved the departure by 15 min or more" | rehearsal: matched labels | label quality (all rehearsal labels were "no change") |
| Independent attestation before the cutoff | yes | rehearsal 1 of 1 | production |
| Spend control: ceiling, floor, never repeat a paid request | yes | production unit check: 56,377 left | first real spend |
| Automation: no command from you | yes | production: wake 8 of 8 lanes | first real collection |
| Alarms by email on loss | yes | production, nothing to alarm on yet | a real alarm |
| 170 extra inputs, seven approved lists | yes | rehearsal: 107 of 170 filled at least once, up to 105 on one record | 63 never filled yet; some need data a given flight lacks |
| Phase 7B export, training, scoring | yes | made-up rows plus rehearsal records | real labelled rows |

## 4. What you asked about: "how will I not be getting these when we built to get these"

You are right to push. "Not getting" was too blunt. Four different situations:

### 4a. Real departure delay (minutes late) as the label
- **Built:** the schedule-revision label: did the provider move the departure time by 15 minutes or more.
- **Not built:** a label of actual minutes late. Checklist item 84 says no lawful source for real departure
  outcomes is found yet (BTS publishes months later and for US flights only).
- **Effect:** a model learns "will the provider's time change", not "will the plane push back late".
  That is stated in the dictionary and the acceptance report.
- **Can it come later?** Only if a source is found. It does not depend on today.

### 4b. Labels for 24-hour and 90-minute records
- **Built:** the outcome request asks about 6-hour flights only (`config/phase6b/outcome-requests.json`,
  `"horizon": "T-6h"`). The three records of one flight share a `group_id` in `pre_fragment_v39`.
- **Effect:** as the export is written now, only the 6-hour record carries a label.
- **Can it come later?** Likely yes without losing data, because the label is per flight and the records
  are linked by `group_id`. Whether the 6-hour outcome is a valid label for a 24-hour record is a method
  question for the Phase 7B plan (the question being asked is "is the final departure moved", not
  "was it moved after this record"). I have not built it, and will not guess the method.

### 4c. Airport, airline and flight number in the kept record
- **By your Packet B decision**, the record keeps coarse bands only. `origin_icao`, `destination_icao`
  and `operating_carrier` are marked "link only" in the feature dictionary: they exist only in the
  temporary source link and are deleted with the provider data.
- **What you do get instead**, derived before deletion and stored in `uv022_research.extended_feature`:
  airline history at the departure airport (late and cancelled share over 24 h, 72 h and 7 d, departures
  in 7 d), route history (the same, per destination), the same airline across every airport read,
  the destination's weather and forecast, the FAA status of the arrival airport, route distance band,
  airport reference facts. All 170 are listed in checkpoint 336.
- **Effect:** you cannot later group the data by airline name. You can analyse by how that airline had
  been doing.

### 4d. Aircraft position, arrivals, previous-leg chain, BTS history, a trained model
| Item | State | Why it matters |
|---|---|---|
| Arrivals board and aircraft chain (items 61, 94, 148) | **not collected** | The signed plan asks the provider for departures only. Arrivals cost the same 2 units, but the direction is in your signed calendar, so changing it means a new package, your signature and a switch off and on. Flights collected before then never have it. |
| Aircraft position (ADS-B, items 18, 62) | code exists, **no job** | A position exists only at that moment; days without the job cannot be filled in later. |
| BTS history (item 64) | reader written, **no file loaded** | Records carry no airport or airline, so BTS rates must be added **when the record is made**. A later join is not possible. Cycle 2 days before it is wired will lack it. |
| Trained model (item 106) | trains, saves and scores | Tested on made-up rows. Needs real labelled rows. |

The honest consequence for 4d: some Cycle 2 days will permanently lack these. That is a limit of what was
signed, not a hidden failure.

## 5. Does everything get derived before the retention period ends?
Source data is deleted 23 hours after purchase (`sourceAccessSeconds` 82,800). For a 6-hour flight
bought Jan 1 at 9:45 AM Pacific:

| Step | When (Pacific) | Needs the source? |
|---|---|---|
| Board bought, saved | 9:45 AM | creates it |
| Record derived and written, proof stored | within minutes, before the flight's cutoff | yes |
| Extra inputs derived and stored | the next "later records" and "notes" wakes | yes |
| Attestation | before the cutoff | no (needs the record) |
| Outcome asked and matched, label written | 6 hours after the window, up to 6 more | asks the provider again |
| Source deleted | Jan 2, about 8:45 AM | deleted |

Everything that needs the source finishes with hours to spare. **If a step is missed, it cannot be redone.**
That case is emailed (hourly watch) and counted (daily yield report).
The safety margin is checked by the safety-stop report: `deletionLate` and `lateLinks` must be 0.

## 6. The old failure causes, and what stands against each now
The long list is in [UV022_GOVERNANCE_REMAINING_WORK.md](../UV022_GOVERNANCE_REMAINING_WORK.md) ("causes of lost data").
Summary: a source row past its limit can no longer block new requests; an uncertain delete leaves a stop
you are emailed about; two clocks start the jobs and a stall alert exists; an optional input never blocks
a record; a paid request with no saved response is counted and never replayed; requests are paced.
**Which of these hold under real production load is unproven until the first day.**

## 7. What could still go wrong
1. A production login or approval differs from the test database. 2. A real response has a shape no test had.
3. A job runs late and misses a cutoff. 4. Weather or FAA stops: the record is kept, that input empty.
5. Too few flights match an outcome. 6. A rule in the signed calendar (airports, windows) yields small
boards: day 1 includes Decatur (KDEC), a very small airport.

## 8. What I am doing next
Real-flight rehearsal of all three horizons on the current code; read the owner queries against what the
rehearsal stores; fix anything that fails; write results as checkpoint 337.

## Correction note (Dec 31, release 134)
- Section 6 said a source row past its limit "can no longer block new requests". That overstates it. An overdue source row can still, correctly, trigger a safety refusal. What changed is that an ordinary late row no longer causes an unintended stop of unrelated requests.
- The emails (hourly watch) and the daily report make a silent loss less likely. They do not guarantee that none happens.
- The database queries were tightened: see the correction note at the end of checkpoint 335.
