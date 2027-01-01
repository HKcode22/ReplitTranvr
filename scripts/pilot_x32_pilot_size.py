#!/usr/bin/env python3
"""X32: what can a small TravelPlex pilot measure? Binomial arithmetic on measured historical rates.

Rates are the X28 historical six-hub results (top 10% flagged): Jul-Aug 7,214 events, 1,912 caught of ~53,507 known
flights; Sep-Dec 9,750 events, 2,315 caught of ~106,537. Flights are treated as independent, which is optimistic
(storms hit many flights together), and TravelPlex's routes differ from the six hubs. Planning aid, not a forecast."""
from math import comb,ceil
PERIODS={"summer (Jul-Aug)":{"events":7214,"caught":1912,"flights":53507},"autumn (Sep-Dec)":{"events":9750,"caught":2315,"flights":106537}}
LEGS=(20,50,100,400,1600)
def at_most(n,p,k):return sum(comb(n,i)*p**i*(1-p)**(n-i) for i in range(k+1))
def rates(r):return {"base":r["events"]/r["flights"],"recall":r["caught"]/r["events"],"precision":r["caught"]/(0.1*r["flights"])}
def row(n,r):
    q=rates(r);events=n*q["base"]
    return {"legs":n,"expectedEvents":events,"expectedCaught":events*q["recall"],"expectedFlags":0.1*n,"chanceFiveOrFewerEvents":at_most(n,q["base"],5)}
def legs_to_measure_recall(r,half_width=0.10):
    q=rates(r);events=ceil(1.96**2*q["recall"]*(1-q["recall"])/half_width**2);return {"events":events,"legs":ceil(events/q["base"])}
if __name__=="__main__":
    for name,r in PERIODS.items():
        print(name,{k:round(v,3) for k,v in rates(r).items()},"to measure recall within 10 points:",legs_to_measure_recall(r))
        for n in LEGS:print("  ",{k:(round(v,2) if isinstance(v,float) else v) for k,v in row(n,r).items()})
