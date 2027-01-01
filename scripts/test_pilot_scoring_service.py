import http.client,json,tempfile,threading,unittest,urllib.request,urllib.error
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x47_candidate_model as x47,pilot_bank_matrix as bm,pilot_bank_experiments as be,pilot_scoring_service as svc
from test_pilot_x14_weather_ablation_audit import synth
class ServiceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)];rng=np.random.default_rng(3)
        today=x47.x28.observable_features(m,x47.x26.departure_minutes(m))
        usual=pd.DataFrame(rng.normal(size=(len(m),6)),columns=list(x47.x46.COLS),index=m.index)
        cls.tmp=tempfile.TemporaryDirectory();folder=Path(cls.tmp.name)/"m"
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=15,learning_rate=.1):
            x47.run_target(m,g,today,usual,usual,today,"material_60",folder)
        cls.server=svc.serve([folder]);threading.Thread(target=cls.server.serve_forever,daemon=True).start()
        row=m.iloc[0];cls.base={k:str(row[k]) for k in x47.FIELDS}
        cls.base.update(origin="ORD",dest="ATL",route="ORD-ATL")
        cls.base.update({k:float(row[k]) for k in (*g["FAA"],*g["WEATHER"]) if pd.notna(row[k])})
    @classmethod
    def tearDownClass(cls):cls.server.shutdown();cls.server.server_close();cls.tmp.cleanup()
    def post(self,body,kind="application/json"):
        url=f"http://127.0.0.1:{self.server.server_address[1]}/score"
        try:
            with urllib.request.urlopen(urllib.request.Request(url,data=json.dumps(body).encode(),headers={"Content-Type":kind}),timeout=20) as r:return r.status,json.load(r)
        except urllib.error.HTTPError as e:return e.code,json.load(e)
    def request(self,as_of="2025-09-02T13:00:00Z",**extra):
        flight={"carrier":self.base["carrier"],"flight":20,"origin":"ORD","dest":"ATL","schedDep":"2025-09-02T15:00:00Z","schedArr":"2025-09-02T17:00:00Z"}
        status={"carrier":self.base["carrier"],"flight":9,"origin":"ORD","dest":"DEN","schedDep":"2025-09-02T09:00:00Z","schedArr":"2025-09-02T11:00:00Z","actualDep":"2025-09-02T10:30:00Z","actualArr":""}
        return {"asOf":as_of,"snapshotAt":as_of,"flight":flight,"base":dict(self.base),"snapshot":[status],**extra}
    def test_scores_with_live_status_and_falls_back_without_it(self):
        code,out=self.post(self.request());self.assertEqual((code,out["status"],out["liveStatusUsed"]),(200,"SCORED",True))
        self.assertTrue(0<=out["targets"]["material_60"]["probability"]<=1);self.assertIn("reasons",out["targets"]["material_60"]);self.assertNotIn("reasons",self.post(self.request("2025-09-02T06:00:00Z"))[1]["targets"]["material_60"])
        self.assertFalse(out["customerAlert"])
        early=self.post(self.request("2025-09-02T06:00:00Z"))[1];self.assertFalse(early["liveStatusUsed"])
        empty=self.request();empty["snapshot"]=[];self.assertEqual(self.post(empty)[1]["targets"]["material_60"]["model"],"REFERENCE_NO_LIVE_STATUS")
    def test_old_or_undated_status_is_not_used(self):
        for change,why in (({"snapshotAt":"2025-09-02T12:31:00Z","asOf":"2025-09-02T13:02:00Z"},"stale"),({"snapshotAt":""},"no pull time"),
                           ({"snapshotAt":"2025-09-02T12:00:00Z"},"too early"),({"snapshotAt":"2025-09-02T14:00:00Z"},"after asOf")):
            out=self.post({**self.request(),**change})[1]
            self.assertFalse(out["liveStatusUsed"],why);self.assertIn(why,out["liveStatusSkipped"])
    def test_stale_usual_inbound_table_is_ignored_and_reported(self):
        fresh=self.post(self.request(usualInbound={"name":"AA9","share":1,"historyThrough":"2025-09-01"}))[1]
        old=self.post(self.request(usualInbound={"name":"AA9","share":1,"historyThrough":"2025-07-01"}))[1]
        self.assertEqual((fresh["usualInboundSkipped"],old["usualInboundSkipped"]),(False,True))
    def test_hostile_or_malformed_requests_do_not_score(self):
        for body in ([],"x",{"flight":[],"base":{}},{"flight":{},"base":5},{**self.request(),"snapshot":[1,2]}):
            code,out=self.post(body);self.assertEqual((code,out["status"]),(200,"NO_SCORE"),body)
        c=http.client.HTTPConnection("127.0.0.1",self.server.server_address[1],timeout=20)
        c.putrequest("POST","/score");c.putheader("Content-Type","application/json");c.putheader("Content-Length",str(svc.MAX_BODY+1));c.endheaders()
        self.assertEqual(c.getresponse().status,413);c.close()
    def test_blank_weather_and_faa_are_refused(self):
        row=pd.DataFrame([{"origin":"ORD"}])
        class Model:m={"referenceColumns":["origin","wx_sknt","retained_origin_gs24"]}
        self.assertEqual(svc.missing_groups(Model,row),["weather","FAA notice"])
        self.assertEqual(svc.missing_groups(Model,row.assign(wx_sknt=1.,retained_origin_gs24=0.)),[])
    def test_router_prefers_a_set_that_used_live_status_and_reports_the_rest(self):
        answers={"a":{"status":"NO_SCORE","reason":"no weather"},"b":{"status":"SCORED","liveStatusUsed":False},"c":{"status":"SCORED","liveStatusUsed":True}}
        with mock.patch.object(svc,"score",lambda name,request:dict(answers[name])):
            out=svc.score_routed([(n,n) for n in "abc"],{});self.assertEqual((out["modelSet"],out["refusedBy"]),("c",{"a":"no weather"}))
            self.assertEqual(svc.score_routed([(n,n) for n in "ab"],{})["modelSet"],"b")
            self.assertEqual(svc.score_routed([("a","a")],{})["status"],"NO_SCORE")
    def test_cancellation_output_is_marked_ranking_only(self):
        model=svc.load_sets([Path(self.tmp.name)/"m"])[0][1]["material_60"]
        self.assertEqual(svc.score({"cancellation":model},self.request())["targets"]["cancellation"]["use"],"RANKING_ONLY")
        self.assertNotIn("use",svc.score({"material_60":model},self.request())["targets"]["material_60"])
    def test_refuses_instead_of_guessing(self):
        late=self.post(self.request("2025-09-02T15:00:00Z"))[1];self.assertEqual(late["status"],"NO_SCORE")
        outside=self.request();outside["flight"]["origin"]="JFK";outside["base"].update(origin="JFK",route="JFK-ATL")
        self.assertIn("six hubs",self.post(outside)[1]["reason"])
        abroad=self.request();abroad["flight"]["dest"]="CUN";abroad["base"].update(dest="CUN",route="ORD-CUN")
        self.assertIn("never seen in training: dest CUN",self.post(abroad)[1]["reason"])
        mismatch=self.request();mismatch["base"]["dest"]="DFW";self.assertEqual(self.post(mismatch)[1]["status"],"NO_SCORE")
        injected=self.request("2025-09-02T06:00:00Z");injected["base"]["today_origin_n"]=5;self.assertEqual(self.post(injected)[1]["status"],"NO_SCORE")
        naive=self.request("2025-09-02T13:00:00");self.assertEqual(self.post(naive)[1]["status"],"NO_SCORE")
        self.assertEqual(self.post(self.request(),"text/plain")[0],404)
if __name__=="__main__":unittest.main()
