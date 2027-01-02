import unittest,pandas as pd
import pilot_t2d_faa_inputs as t2d

class T2DTests(unittest.TestCase):
    def test_model_inputs_include_faa_notice_fields(self):
        features=t2d.model_inputs()
        for k in ("z_o_gs","z_o_gdp","z_o_prog24","z_nas_prog3h","z_o_plan"):
            self.assertIn(k,features)

    def test_coverage_counts_nonzero_for_flag_fields(self):
        df=pd.DataFrame({"flight_date":pd.date_range("2025-07-01",periods=4),"z_o_gs":[0,1,0,1],"z_o_gdp":[0.0,0.0,0.5,1.0]})
        report=t2d.coverage(df,["z_o_gs","z_o_gdp","z_missing"])
        self.assertEqual(report["notBuilt"],["z_missing"]);self.assertEqual(report["built"]["z_o_gs"],0.5)

if __name__=="__main__":unittest.main()
