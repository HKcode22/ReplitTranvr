import math,tempfile,unittest
from datetime import datetime,timedelta,timezone
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x52_all_airports as x52,pilot_x84_portable_model as x84,pilot_portable_features as portable,pilot_scoring_service as svc,pilot_candidate_scorer as scorer
def leg(date,flight,origin,dest,dep,arr,delay=0,tail="N1",carrier="HA"):
    return dict(FlightDate=date,Reporting_Airline=carrier,Flight_Number_Reporting_Airline=flight,Tail_Number=tail,Origin=origin,Dest=dest,OriginState="HI",DestState="HI",
        CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=90,DepDelay=delay,ArrDelay=delay,Cancelled=0,Diverted=0,Distance=600)
def at(hhmm,day=4):return datetime(2025,3,day,hhmm//100,hhmm%100,tzinfo=timezone.utc)
def status(carrier,flight,origin,dest,dep,delay,cutoff):
    left=at(dep)+timedelta(minutes=delay);landed=left+timedelta(minutes=90)
    return {"date":"2025-03-04","carrier":carrier,"flight":flight,"origin":origin,"dest":dest,"schedDep":at(dep).isoformat(),"schedArr":(at(dep)+timedelta(minutes=90)).isoformat(),
        "actualDep":left.isoformat() if left<=cutoff else "","actualArr":landed.isoformat() if landed<=cutoff else "","notDeparted":left>cutoff}
class PortableTests(unittest.TestCase):
    def test_live_inputs_match_the_training_inputs(self):
        for late in (0,90,400):
            def day(i,d):return [leg(f"2025-03-0{i}",10,"OGG","HNL",1130,1300,d),leg(f"2025-03-0{i}",11,"HNL","LIH",700,830,late,"N2"),
                leg(f"2025-03-0{i}",12,"HNL","LIH",800,930,0,"N3","UA"),leg(f"2025-03-0{i}",20,"HNL","KOA",1800,1930)]
            m=x52.build([pd.DataFrame(sum((day(i,0) for i in (1,2,3)),[])+day(4,late))],modulus=1)
            want=m[(m.date=="2025-03-04")&(m.route=="HNL-KOA")].iloc[0];cut=at(1800)-timedelta(minutes=150)
            flight={"date":"2025-03-04","carrier":"HA","flight":20,"origin":"HNL","dest":"KOA","schedDep":at(1800).isoformat(),"schedArr":at(1930).isoformat(),"localDep":"2025-03-04T18:00:00","miles":600}
            snapshot=[status("HA",10,"OGG","HNL",1130,late,cut),status("HA",11,"HNL","LIH",700,late,cut),status("UA",12,"HNL","LIH",800,0,cut)]
            got={**portable.base_fields(flight),**portable.features(flight,snapshot,{"name":"HA10","share":1.0})}
            for k in (*x52.FIELDS,*x52.TODAY,*x52.INBOUND):
                if isinstance(got[k],str):self.assertEqual(got[k],want[k],(late,k))
                else:self.assertTrue((math.isnan(got[k]) and math.isnan(want[k])) or abs(got[k]-want[k])<1e-9,(late,k,got[k],want[k]))
    def test_saved_model_is_served_for_an_airport_outside_the_hubs(self):
        rng=np.random.default_rng(0);dates=[d.strftime("%Y-%m-%d") for d in pd.date_range("2024-01-01","2025-12-31")];n=len(dates)*12
        m=pd.DataFrame({"date":np.repeat(dates,12),"identity":[str(i) for i in range(n)],"hawaii":False})
        for k,v in (("carrier",["HA"]),("origin",["HNL","OGG"]),("dest",["KOA"]),("route",["HNL-KOA"]),("month",["01","03"]),("dow",["1"]),("hour",["18"]),("hourbin",["4"]),("distancebin",["2"])):m[k]=rng.choice(v,n)
        for k in (*x52.TODAY,*x52.INBOUND):m[k]=rng.random(n)
        for t in x84.TARGETS:m[t]=(rng.random(n)<.25).astype(float)
        with mock.patch.dict(x84.be.CAT_PARAMS,iterations=10,depth=3,learning_rate=.1),mock.patch.dict(x84.be.PARAMS,n_estimators=10,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            x84.build_candidate(m,"material_60",Path(t)/"m");model=scorer.Candidate(Path(t)/"m")
        flight={"carrier":"HA","flight":20,"origin":"HNL","dest":"KOA","schedDep":"2027-01-04T04:00:00Z","schedArr":"2027-01-04T05:00:00Z","localDep":"2027-01-03T18:00:00","miles":600}
        request={"asOf":"2027-01-04T01:30:00Z","snapshotAt":"2027-01-04T01:30:00Z","flight":flight,"base":{},"snapshot":[{"carrier":"HA","flight":1,"origin":"HNL","dest":"LIH","schedDep":"2027-01-03T22:00:00Z","schedArr":"2027-01-03T23:00:00Z","actualDep":"2027-01-03T23:30:00Z","actualArr":""}]}
        out=svc.score({"material_60":model},request)
        self.assertEqual((out["status"],out["liveStatusUsed"]),("SCORED",True),out)
        self.assertEqual(svc.score({"material_60":model},{**request,"flight":{**flight,"miles":None}})["status"],"NO_SCORE")
if __name__=="__main__":unittest.main()
