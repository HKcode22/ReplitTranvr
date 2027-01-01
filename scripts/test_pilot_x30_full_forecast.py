import math,unittest
from datetime import datetime,timezone
import pilot_x30_full_forecast as x30
from iem_taf_asof_candidates import FIELDS
def at(d,h,m=0):return datetime(2025,3,d,h,m,tzinfo=timezone.utc)
def line(issued,start,ftype,wind="",end="",wx="[]",tempo="False"):
    row=dict.fromkeys(FIELDS,"");row.update(station="KORD",valid=issued,fx_valid=start,fx_valid_end=end,raw="x",is_tempo=tempo,is_amendment="False",sknt=wind,visibility="6.01",skyc="[]",skyl="[]",presentwx=wx,product_id="p"+issued,ftype=ftype)
    return ",".join('"%s"'%row[k] for k in FIELDS)
BODY=",".join(FIELDS)+"\n"+"\n".join([
    line("2025-03-01 05:20","2025-03-01 05:20","Observation","5"),
    line("2025-03-01 05:20","2025-03-01 23:00","Forecast","9"),
    line("2025-03-01 05:20","2025-03-02 08:00","Temporary",end="2025-03-02 11:00",wx="['TSRA']",tempo="True"),
    line("2025-03-02 12:00","2025-03-02 12:00","Observation","40")])+"\n"
class X30Tests(unittest.TestCase):
    def setUp(self):self.p,_=x30.parse(BODY.encode(),"ORD");self.c=sorted(self.p)
    def test_cycle_end_covers_amendments(self):
        self.assertEqual(x30.validity_end(at(1,5,20),30),at(2,12));self.assertEqual(x30.validity_end(at(1,8,37),30),at(2,12))
    def test_last_block_is_kept_overlay_is_separate_and_future_is_unused(self):
        f=x30.features(self.p,self.c,"ORD",at(2,9),1470)
        self.assertEqual(f[0],9.);self.assertEqual(f[7],1.);self.assertEqual(f[11],1.);self.assertEqual(f[13],1.)
    def test_expired_not_yet_issued_and_later_issue_rules(self):
        self.assertEqual(x30.features(self.p,self.c,"ORD",at(2,12),1470)[13],0.)      # at the end of validity
        self.assertEqual(x30.features(self.p,self.c,"ORD",at(1,6),150)[13],0.)        # nothing issued by the cutoff
        self.assertEqual(x30.features(self.p,self.c,"ORD",at(2,15),150)[0],40.)       # 150 min before 15:00 sees the 12:00 issue
        self.assertTrue(math.isnan(x30.features(self.p,self.c,"ORD",at(2,15),1470)[0]))  # a day earlier it cannot
if __name__=="__main__":unittest.main()
