import subprocess,sys,tempfile,unittest
from pathlib import Path
import numpy as np,pandas as pd
import pilot_t2b_history_inputs as t2b

MASTER="N-NUMBER,MFR MDL CODE,YEAR MFR,\n1AA,X1,2010,\n"
REF="CODE,MFR,MODEL,NO-ENG,NO-SEATS,\nX1,BOEING,737-800,2,189,\n"
DEREG="N-NUMBER,MFR-MDL-CODE,YEAR-MFR,\n1AA,X1,1990,\n2BB,X1,2001,\n"

class T2BTests(unittest.TestCase):
    def test_registry_prefers_master_and_counts_engines(self):
        table=t2b.registry_table(MASTER,REF,DEREG).set_index("tail")
        self.assertEqual(table.loc["N1AA","year"],2010);self.assertEqual(table.loc["N2BB","year"],2001)
        self.assertEqual(table.loc["N1AA","eng"],2);self.assertEqual(table.loc["N1AA","seats"],189)

    def test_official_history_builder_runs_unchanged_and_uses_only_earlier_days(self):
        days=pd.date_range("2025-06-20","2025-07-10")
        def frame(last_cancelled):
            raw=pd.DataFrame({"flight_date":days,"carrier":"WN","tail":"N1AA","flight_num":"10","origin":"STL","dest":"DEN",
                "crs_dep_time":900,"crs_arr_time":1100,"crs_elapsed":120.0,"act_elapsed":125.0,"dep_delay":0.0,"arr_delay":0.0,"arr15":0.0,
                "cancelled":0.0,"diverted":0.0,"taxi_out":12.0,"taxi_in":5.0,"dis":0})
            back=raw.assign(flight_num="11",origin="DEN",dest="STL",crs_dep_time=1300,crs_arr_time=1600)
            raw=pd.concat([raw,back],ignore_index=True)
            raw.loc[raw.index[-1],["cancelled","dis"]]=[last_cancelled,int(last_cancelled)]   # the last return flight
            return raw
        def build(last):
            with tempfile.TemporaryDirectory() as t:
                work=Path(t);(work/"data/faa").mkdir(parents=True);frame(last).to_parquet(work/"data/raw_all.parquet")
                t2b.registry_table(MASTER,REF).to_parquet(work/"data/faa/tails.parquet")
                subprocess.run([sys.executable,str(t2b.ROOT/"scripts/combined-round2/build_extra_hist.py"),"2","z.parquet"],cwd=work,check=True,capture_output=True)
                return pd.read_parquet(work/"z.parquet")
        clean,changed=build(0.0),build(1.0)
        pd.testing.assert_frame_equal(clean,changed)   # a flight's own outcome cannot change its inputs
        report=t2b.coverage(clean,["z_seats","z_tail30_rate","z_nws"],months=("2025-07",))
        self.assertEqual(report["notBuilt"],["z_nws"]);self.assertEqual(report["built"]["z_seats"],1.0)
if __name__=="__main__":unittest.main()
