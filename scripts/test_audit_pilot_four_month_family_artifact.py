import unittest
from pathlib import Path
from audit_pilot_four_month_family_artifact import audit_archive,audit_admission,HEADS

def head_receipt(name,good):
    b=.1
    value=b-.01 if good else b+.01
    return ({'name':name,'brier':value,'constantBrier':b,
             'positiveGain':b-value,'beatConstant':good},
            {'brier':value,'baselineBrier':b},
            {'comparedOn':100,'model':{'brier':value}},
            {'weights':[0.0]*8192})

class FamilyArtifactGuardTests(unittest.TestCase):
    def test_archive_requires_exact_existing_pin(self):
        with self.assertRaisesRegex(ValueError,'SHA-256 pin'):
            audit_archive('/not/a/file','bad')
        with self.assertRaisesRegex(ValueError,'unavailable'):
            audit_archive('/not/a/file','f0cb5f32841ed17516f18f29f87b945ac8a4fd83c6be16e47745396e08c85e9d')
    def test_exact_six_head_arithmetic_and_no_promotion(self):
        lst=[];metrics={};target={};fits={}
        for i,n in enumerate(HEADS):
            x,m,r,fit=head_receipt(n,i<2)
            lst.append(x);metrics[n]=m;target[n]=r;fits[n]=fit
        adm={'status':'RESEARCH_MODEL_FAILS_BASELINE_GATE','headsTotal':6,
             'headsBeatingConstant':2,'headComparisons':lst,
             'independentProspectiveValidation':False,'operationalTMinusQualified':False,
             'automaticPromotionAllowed':False,'customerReady':False}
        out=audit_admission(adm,metrics,{'targets':target},{'fitted':fits})
        self.assertEqual(sum(x['improvedOnConstant'] for x in out.values()),2)
        changed=[dict(x) for x in lst];changed[4]['beatConstant']=True
        with self.assertRaisesRegex(ValueError,'baseline decision arithmetic'):
            audit_admission({**adm,'headComparisons':changed},metrics,{'targets':target},{'fitted':fits})
        with self.assertRaisesRegex(ValueError,'unproven release'):
            audit_admission({**adm,'customerReady':True},metrics,{'targets':target},{'fitted':fits})
    def test_model_weights_must_be_finite(self):
        lst=[];metrics={};targets={};fits={}
        for i,n in enumerate(HEADS):
            x,m,r,fit=head_receipt(n,i<2)
            lst.append(x);metrics[n]=m;targets[n]=r;fits[n]=fit
        fits['material_60']['weights'][0]=float('nan')
        adm={'status':'RESEARCH_MODEL_FAILS_BASELINE_GATE','headsTotal':6,
             'headsBeatingConstant':2,'headComparisons':lst,
             'independentProspectiveValidation':False,'operationalTMinusQualified':False,
             'automaticPromotionAllowed':False,'customerReady':False}
        with self.assertRaisesRegex(ValueError,'unsafe native weights'):
            audit_admission(adm,metrics,{'targets':targets},{'fitted':fits})

if __name__=='__main__':unittest.main()
