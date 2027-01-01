import math,random,unittest
from datetime import datetime,timedelta,timezone
import numpy as np,pandas as pd
import pilot_live_features as live,pilot_x28_observable_sameday as x28
START=datetime(2025,3,2,6,0,tzinfo=timezone.utc)
def iso(t):return "" if t is None else t.isoformat()
def record(carrier,flight,origin,dest,sched,delay=0,cancelled=False,block=120):
    left=None if cancelled else sched+timedelta(minutes=delay)
    return {"carrier":carrier,"flight":flight,"origin":origin,"dest":dest,"schedDep":iso(sched),"schedArr":iso(sched+timedelta(minutes=block)),
            "actualDep":iso(left),"actualArr":iso(None if left is None else left+timedelta(minutes=block)),"cancelled":cancelled}
class LiveFeatureTests(unittest.TestCase):
    def test_same_day_shares_match_the_research_features(self):
        rng=random.Random(5);flights=[]
        for i in range(400):
            o,d=rng.sample(["STL","ORD","ATL","DFW"],2);cancel=rng.random()<.05
            flights.append(record(rng.choice(["AA","UA"]),i,o,d,START+timedelta(minutes=rng.randrange(0,1080)),rng.choice([0,5,59,60,61,240,600]),cancel))
        m=pd.DataFrame({"origin":[f["origin"] for f in flights],"dest":[f["dest"] for f in flights],"carrier":[f["carrier"] for f in flights]})
        m["cancellation"]=[float(f["cancelled"]) for f in flights]
        m["material_60"]=[1. if f["cancelled"] else float(live.utc(f["actualDep"])-live.utc(f["schedDep"])>=timedelta(minutes=60)) for f in flights]
        minutes=np.array([(live.utc(f["schedDep"])-START).total_seconds()/60 for f in flights])
        research=x28.observable_features(m,minutes)
        for i in range(0,400,7):
            got=live.same_day(flights[i],flights,live.HUBS)
            for k,v in got.items():
                w=research[k].iloc[i]
                self.assertTrue((math.isnan(v) and math.isnan(w)) or abs(v-w)<1e-12,(i,k,v,w))
    def test_inbound_uses_only_facts_before_the_cutoff(self):
        dep=datetime(2025,3,2,15,0,tzinfo=timezone.utc);flight=record("AA",20,"ORD","ATL",dep)
        def run(delay):return live.usual_inbound(flight,[record("AA",10,"STL","ORD",dep-timedelta(minutes=210),delay,block=90)],"AA10",.8)
        self.assertEqual(run(0)["usual_state"],1.);late=run(200);self.assertEqual((late["usual_state"],late["usual_known_delay"]),(2.,60.))
        self.assertEqual(run(200),run(500))
        self.assertEqual(live.usual_inbound(flight,[],"AA10",.8,("ORD",))["usual_found"],0.)
        self.assertTrue(math.isnan(live.usual_inbound(flight,[],"AA10",.8)["usual_found"]))
        with self.assertRaises(ValueError):live.utc("2025-03-02T10:00:00")

    def test_unknown_status_is_not_late_and_irrelevant_snapshots_say_nothing(self):
        dep=datetime(2025,3,2,18,0,tzinfo=timezone.utc);flight=record("AA",20,"ORD","ATL",dep)
        unknown={**record("AA",5,"ORD","DFW",dep-timedelta(minutes=400)),"actualDep":"","actualArr":""}
        elsewhere=record("AA",6,"JFK","BOS",dep-timedelta(minutes=400))
        for snapshot in ([unknown],[elsewhere],[]):
            self.assertTrue(all(math.isnan(v) for v in live.same_day(flight,snapshot).values()),snapshot)
        self.assertEqual(live.same_day(flight,[{**unknown,"notDeparted":True}])["today_origin_material_60_share"],1.)
        self.assertEqual(live.same_day(flight,[],live.HUBS)["today_origin_n"],0.)
        inbound={**record("AA",10,"STL","ORD",dep-timedelta(minutes=210),block=90),"actualDep":"","actualArr":""}
        self.assertTrue(math.isnan(live.usual_inbound(flight,[inbound],"AA10",.8)["usual_state"]))
    def test_duplicates_merge_and_contradictions_are_refused(self):
        dep=datetime(2025,3,2,15,0,tzinfo=timezone.utc);a=record("AA",1,"ORD","DFW",dep);pulled=dep+timedelta(hours=5)
        other=record("AA",2,"ORD","DFW",dep)
        self.assertEqual(live.clean([a,dict(a),{**a,"actualArr":""}],pulled)[1],0);self.assertEqual(len(live.clean([a,dict(a)],pulled)[0]),1)
        for bad in ([a,{**a,"actualDep":iso(dep+timedelta(minutes=5))}],[{**a,"notDeparted":True}]):
            self.assertEqual(live.clean([*bad,other],pulled),([other],1))
        with self.assertRaises(ValueError):live.clean([{**a,"actualArr":iso(pulled+timedelta(hours=1))}],pulled)

class InboundParityTests(unittest.TestCase):
    def test_live_inbound_matches_research_rule(self):
        import pilot_x46_usual_inbound as x46
        def leg(date,flight,origin,dest,dep,arr,delay):
            return dict(FlightDate=date,Reporting_Airline="AA",Flight_Number_Reporting_Airline=flight,Tail_Number="N1",Origin=origin,Dest=dest,CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=90,DepDelay=delay,ArrDelay=delay,Cancelled=0)
        base=datetime(2025,3,4,0,0,tzinfo=timezone.utc)
        for delay in (0,45,130,200,400):
            rows=[leg(f"2025-03-0{i}",n,o,d,t,a,delay if (i,n)==(4,10) else 0) for i in (1,2,3,4) for n,o,d,t,a in ((10,"MSN","ORD",1130,1300),(20,"ORD","ATL",1500,1800))]
            f=x46.build([pd.DataFrame(rows)]);want=f[(f.date=="2025-03-04")&(f.origin=="ORD")].iloc[0]
            flight=record("AA",20,"ORD","ATL",base+timedelta(hours=15))
            got=live.usual_inbound(flight,[record("AA",10,"MSN","ORD",base+timedelta(hours=11,minutes=30),delay,block=90)],"AA10",1.)
            for k,v in got.items():
                self.assertTrue((math.isnan(v) and math.isnan(want[k])) or abs(v-want[k])<1e-9,(delay,k,v,want[k]))

class UsualTableTests(unittest.TestCase):
    def test_table_needs_three_sightings_and_a_recent_end_date(self):
        def legs(day):
            base=datetime(2025,3,day,11,0,tzinfo=timezone.utc)
            return [{**record("AA",n,o,d,base+timedelta(hours=h),block=90),"date":f"2025-03-0{day}","tail":"N1"} for n,o,d,h in ((10,"MSN","ORD",0),(20,"ORD","ATL",4))]
        rows=sum((legs(i) for i in (1,2,3)),[])
        self.assertEqual(live.usual_table(rows,"2025-03-03")["table"],{"AA20|ORD|ATL":{"name":"AA10","share":1.0}})
        self.assertEqual(live.usual_table(rows,"2025-03-02")["table"],{})
        departure=datetime(2025,3,4,15,0,tzinfo=timezone.utc)
        self.assertTrue(live.table_is_current("2025-03-03",departure))
        for bad in ("2025-03-04","2025-02-20","",None):self.assertFalse(live.table_is_current(bad,departure),bad)
if __name__=="__main__":unittest.main()
