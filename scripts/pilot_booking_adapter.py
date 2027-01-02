#!/usr/bin/env python3
"""Join two pieces of the pilot: a booking in the agency booking API's input format -> the pilot research models.

Usage: python scripts/pilot_booking_adapter.py booking.json 2027-01-12T15:00:00Z out.html
Made-up or consented bookings only. Booking ids, record locators and client ids are NOT passed to the models or page.
A leg without both time zones and an arrival date is listed as not scorable; no time is invented."""
import argparse,json,tempfile
from datetime import datetime,timedelta,timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import pilot_demo as demo
def utc(date,clock,zone):
    local=datetime.fromisoformat(f"{date}T{clock}").replace(tzinfo=ZoneInfo(zone));out=local.astimezone(timezone.utc)
    if out.astimezone(ZoneInfo(zone)).replace(tzinfo=None)!=local.replace(tzinfo=None):raise ValueError("local time does not exist")
    return out.strftime("%Y-%m-%dT%H:%M:%SZ")
def itinerary(booking,as_of):
    """(itinerary for pilot_demo.run, legs left out with reasons). The operating flight of a codeshare is scored."""
    flights=[];left=[]
    if booking.get("status")=="cancelled":return {"asOf":as_of,"flights":[]},[{"flight":"all legs","reason":"booking is cancelled"}]
    for s in booking["segments"]:
        carrier=s.get("operatingCarrier") or s["carrier"];number=s.get("operatingFlightNumber") or s["flightNumber"];name=f"{carrier} {number} {s['origin']}-{s['dest']}"
        missing=[k for k in ("originTimeZone","destTimeZone","arrivalDate") if not s.get(k)]
        if missing:left.append({"flight":name,"reason":"booking lacks "+", ".join(missing)});continue
        try:departure=utc(s["date"],s["departureLocal"],s["originTimeZone"]);arrival=utc(s["arrivalDate"],s["arrivalLocal"],s["destTimeZone"])
        except (ValueError,KeyError) as error:left.append({"flight":name,"reason":"bad time or time zone: "+str(error)});continue
        if arrival<=departure:left.append({"flight":name,"reason":"arrival is not after departure"});continue
        flights.append({"carrier":carrier,"flight":int(number),"origin":s["origin"],"dest":s["dest"],"schedDep":departure,"schedArr":arrival,
            "localDep":f"{s['date']}T{s['departureLocal']}","localArr":f"{s['arrivalDate']}T{s['arrivalLocal']}","miles":s.get("miles"),"usualInbound":None})
    return {"asOf":as_of,"flights":flights},left
def score(booking,as_of,sets,log,table=None):
    plan,left=itinerary(booking,as_of)
    results,connections=demo.run(plan,sets,log,table) if plan["flights"] else ([],[])
    return plan,results,connections,left
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("booking",type=Path);a.add_argument("as_of");a.add_argument("out",type=Path);x=a.parse_args()
    from pilot_connection_risk import load_table
    import pilot_scoring_service as svc,pilot_shadow_log as shadow
    with tempfile.TemporaryDirectory() as t:
        log=Path(t)/"log.jsonl"
        plan,results,connections,left=score(json.loads(x.booking.read_text()),x.as_of,svc.load_sets([demo.MODELS/f for f in demo.FOLDERS]),log,load_table(demo.MODELS/"pilot-x65-connection"/"table.json"))
        if plan["flights"]:x.out.write_text(demo.page(plan,results,connections,shadow.read(log)))
    print(json.dumps({"asOf":x.as_of,"results":results,"connections":connections,"notScorable":left},indent=2))
