#!/usr/bin/env python3
"""
Makes FAKE BTS-shaped on-time files so train_model.py can be tested end to end
without real data. Numbers from a run on these files say nothing about real
flights; they only show the pipeline works and that it can find patterns that
are there.

Usage: python3 -I make_synthetic_bts.py OUTDIR [--months 2026-01 2026-02 2026-03] [--flights-per-day 2500]
"""
import argparse
import os

import numpy as np
import pandas as pd

CARRIERS = ["AA", "DL", "UA", "WN", "B6", "AS", "NK", "F9", "G4", "HA"]
AIRPORTS = ["ATL", "DFW", "DEN", "ORD", "LAX", "JFK", "LAS", "MCO", "MIA", "CLT", "SEA", "PHX", "EWR", "SFO",
            "IAH", "BOS", "FLL", "MSP", "LGA", "DTW", "PHL", "SLC", "BWI", "DCA", "SAN", "MDW", "TPA", "BNA",
            "AUS", "HNL"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--months", nargs="+", default=["2026-01", "2026-02", "2026-03"])
    ap.add_argument("--flights-per-day", type=int, default=2500)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    rng = np.random.default_rng(42)

    carrier_eff = dict(zip(CARRIERS, rng.normal(0, 0.35, len(CARRIERS))))
    airport_eff = dict(zip(AIRPORTS, rng.normal(0, 0.3, len(AIRPORTS))))
    hour_eff = np.array([0.6 * (h - 6) / 17 for h in range(24)])  # later = worse
    dow_eff = np.array([0.15, -0.15, -0.1, 0.1, 0.2, -0.05, 0.05])  # Mon..Sun

    # a fixed schedule of flight numbers, each with its own hidden reliability
    n_sched = a.flights_per_day
    sched = pd.DataFrame({
        "carrier": rng.choice(CARRIERS, n_sched),
        "num": rng.integers(1, 6000, n_sched),
        "origin": rng.choice(AIRPORTS, n_sched),
        "dest": rng.choice(AIRPORTS, n_sched),
        "hour": np.clip(rng.normal(13, 4.5, n_sched).round(), 5, 23).astype(int),
        "minute": rng.choice([0, 15, 30, 45], n_sched),
        "flight_eff": rng.normal(0, 0.5, n_sched),
        "distance": rng.integers(150, 2800, n_sched),
    })
    sched = sched[sched.origin != sched.dest].drop_duplicates(["carrier", "num"])

    for ym in a.months:
        days = pd.date_range(f"{ym}-01", periods=pd.Period(ym).days_in_month, freq="D")
        rows = []
        for d in days:
            day_shock = rng.normal(0, 0.4)  # a bad-weather day hits everyone
            airport_shock = {ap: rng.normal(0, 0.3) for ap in AIRPORTS}
            z = (-1.5 + sched.carrier.map(carrier_eff) + sched.origin.map(airport_eff)
                 + 0.6 * sched.dest.map(airport_eff) + hour_eff[sched.hour] + dow_eff[d.dayofweek]
                 + sched.flight_eff + day_shock + sched.origin.map(airport_shock))
            p = 1 / (1 + np.exp(-z))
            dis = rng.random(len(sched)) < p
            canc = dis & (rng.random(len(sched)) < 0.12)
            dep_delay = np.where(dis, rng.gamma(2, 25, len(sched)), rng.normal(-3, 6, len(sched)))
            rows.append(pd.DataFrame({
                "FlightDate": d.strftime("%Y-%m-%d"),
                "IATA_CODE_Reporting_Airline": sched.carrier.values,
                "Flight_Number_Reporting_Airline": sched.num.values,
                "Origin": sched.origin.values,
                "Dest": sched.dest.values,
                "CRSDepTime": sched.hour.values * 100 + sched.minute.values,
                "DepDelay": np.where(canc, np.nan, dep_delay.round()),
                "ArrDel15": np.where(canc, np.nan, dis.astype(float)),
                "Cancelled": canc.astype(float),
                "Diverted": 0.0,
                "Distance": sched.distance.values.astype(float),
            }))
        pd.concat(rows).to_csv(os.path.join(a.out, f"SYNTHETIC_{ym}.csv"), index=False)
        print("wrote", ym)


if __name__ == "__main__":
    main()
