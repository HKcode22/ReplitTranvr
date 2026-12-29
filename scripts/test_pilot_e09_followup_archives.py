import io,unittest,zipfile
from pathlib import PurePosixPath
from pilot_e09_followup_archives import verify_weight,scope
from pilot_e09_artifact_diagnostics import sha,MONTHS
class Followup(unittest.TestCase):
    def test_exact_weight_bytes_and_path(self):
        b=io.BytesIO()
        with zipfile.ZipFile(b,'w') as z:z.writestr('x/a.txt',b'abc')
        with zipfile.ZipFile(b) as z:
            f={'modelSha256':sha(b'abc'),'nativeReloadParity':True}
            self.assertEqual(verify_weight(z,PurePosixPath('.'),'x','a.txt',f)['sha256'],sha(b'abc'))
            with self.assertRaises(ValueError):verify_weight(z,PurePosixPath('.'),'x','../a.txt',f)
            with self.assertRaises(ValueError):verify_weight(z,PurePosixPath('.'),'x','a.txt',{**f,'modelSha256':'0'*64})
    def test_scope_refuses_protected_or_promotion(self):
        r={'status':'MATCHED_HISTORICAL_RESEARCH','sourceMonths':MONTHS,'actualModelFitCount':8,
           **{k:False for k in ('protectedMonthsOpened','independentHoldoutEvaluated','developmentUsedForSelection','customerReady','promotionAllowed','historicalReceiverReceiptVerified')}}
        scope(r,8)
        with self.assertRaises(ValueError):scope({**r,'protectedMonthsOpened':True},8)
        with self.assertRaises(ValueError):scope(r,7)
if __name__=='__main__':unittest.main()
