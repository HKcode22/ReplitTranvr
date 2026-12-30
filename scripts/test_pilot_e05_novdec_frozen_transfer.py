import unittest
import io,json
from contextlib import redirect_stdout
import numpy as np,pandas as pd
from pilot_e05_novdec_frozen_transfer import (
 preflight_transfer,frozen_fold2_receipt,TRANSFER_MONTHS,SOURCE_RUN,SOURCE_SHA,
 ALLOWED,TARGETS,emit_completion)
from pilot_e05_full_year_faa_robustness import SCENARIOS,COMPATIBLE

class NovemberDecemberFrozenNativeTransferTests(unittest.TestCase):
 def frame(self):
  n=400;months=['2025-11-07']*200+['2025-12-12']*200
  return pd.DataFrame({"date":months,"split":["train"]*n,
   "identity":[f"{i:064x}" for i in range(n)],
   "origin":["STL"]*n,"cancellation":[0,1]*200,
   "material_60":[0,1]*200})
 def saved(self):
  fits=[]
  for name in ALLOWED:
   fits.append({"candidate":name,"nativeReloadParity":True,
    "firstFitDate":"2025-01-01","lastFitDate":"2025-08-31",
    "firstValidationDate":"2025-09-01","lastValidationDate":"2025-10-31",
    "features":None,"trainCategories":None})
  from pilot_e05_full_year_faa_robustness import FIELDS,CANDIDATES
  for f in fits:
   f["features"]=list(FIELDS)+list(CANDIDATES[f["candidate"]])
   f["trainCategories"]={k:["STL","DFW"] for k in FIELDS}
  return {"targetsByFold":{"fold2":{t:{"target":t,"fold":2,
    "fits":fits} for t in TARGETS}},"status":"MATCHED_2025_FORWARD_RESEARCH"}
 def audit(self):return {"status":"VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION",
    "sourceRunId":SOURCE_RUN,"sourceCommit":SOURCE_SHA,
    "actualNativeFits":20,"customerReady":False,"canPromote":False}
 def test_no_future_or_exposed_month_admission(self):
  f=self.frame()
  x=preflight_transfer(TRANSFER_MONTHS,f)
  self.assertEqual(x["cancellation"]["positive"],200)
  self.assertEqual(x["material_60"]["unknown"],0)
  for bad in ["2024-04-01","2025-08-30","2026-01-01","2026-03-01"]:
   o=f.copy();o.loc[0,"date"]=bad
   with self.subTest(date=bad),self.assertRaises(ValueError):
    preflight_transfer(TRANSFER_MONTHS,o)
  with self.assertRaises(ValueError):
   preflight_transfer(("2025-10","2025-12"),f)
 def test_original_source_hash_unique_roles_and_known_target_support(self):
  for update in [
   lambda d:d.assign(identity="a"*64),
   lambda d:d.assign(split="development"),
   lambda d:d.assign(cancellation=[0]*len(d)),
   lambda d:d.iloc[:120].copy()
  ]:
   with self.assertRaises(ValueError):preflight_transfer(TRANSFER_MONTHS,update(self.frame()))
 def test_frozen_fold2_native_original_source_not_later_fit(self):
  require=frozen_fold2_receipt(self.audit(),self.saved())
  self.assertEqual(set(require),set(TARGETS))
  for mut in [
   lambda x:x["targetsByFold"]["fold2"]["cancellation"]["fits"][0].update(lastFitDate="2025-11-01"),
   lambda x:x["targetsByFold"]["fold2"]["cancellation"]["fits"][0].update(firstValidationDate="2026-01-01"),
   lambda x:x["targetsByFold"]["fold2"]["cancellation"]["fits"][0].update(nativeReloadParity=False)
  ]:
   import copy
   x=copy.deepcopy(self.saved());mut(x)
   with self.assertRaises(ValueError):frozen_fold2_receipt(self.audit(),x)
 def test_research_only_native_audit_admission_before_source(self):
  audit=self.audit();saved=self.saved()
  for key,value in [("customerReady",True),("actualNativeFits",19),
    ("sourceCommit","0"*40),("canPromote",True)]:
   other={**audit,key:value}
   with self.assertRaises(ValueError):frozen_fold2_receipt(other,saved)
  self.assertEqual(COMPATIBLE["ALL_FAA_UNAVAILABLE"],"STATIC")
  self.assertEqual(COMPATIBLE["ORIGIN_UNAVAILABLE"],"PEER_SPECIALIST")

 def test_completion_stdout_strict_json_and_flush(self):
  data={t:{s:{"pairedCompatibleMinusDropoutBrier":{"catboostMinusNodeBrierPoint":-0.001}}
           for s in SCENARIOS} for t in TARGETS}
  out=io.StringIO()
  with redirect_stdout(out):emit_completion(400,data)
  marker,payload=out.getvalue().strip().split(" ",1)
  self.assertEqual(marker,"E05_NOVDEC_FROZEN_TRANSFER_COMPLETED")
  self.assertEqual(json.loads(payload),{"scheduledRows":400,"newFits":0,
   "fold2OriginalWeights":10,"pairedBrier":{t:{s:-0.001 for s in SCENARIOS} for t in TARGETS}})
  data[TARGETS[0]][SCENARIOS[0]]["pairedCompatibleMinusDropoutBrier"]["catboostMinusNodeBrierPoint"]=float("nan")
  with self.assertRaises(ValueError),redirect_stdout(io.StringIO()):emit_completion(400,data)

if __name__=="__main__":unittest.main()
