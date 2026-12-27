"""Source-free integrity regression tests. Real eight-model inference is in CI."""
import copy
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import numpy as np
from scipy.special import expit,logit
from pilot_static_bundle_inference import (
    FEATURES,HEADS,FAMILIES,ARTIFACT_FILES,
    read_verified_bundle,validated_rows,encode_train_dictionary,calibrated)


def fixture(tmp):
    vocab={'schema':'travnr-pilot-train-only-static-category-dictionary-v1',
        'featureNames':list(FEATURES),'customerReady':False,
        'noPostflightOrTail':True,'categories':{f:['1'] for f in FEATURES}}
    content={'logistic-xgboost-category-dictionary.json':json.dumps(vocab).encode()}
    report={'schema':'travnr-pilot-unknown-tail-fallback-matched-21month-v1',
        'status':'FOUR_REAL_FITS_PER_TWO_TARGETS_STATIC_UNKNOWN_TAIL_RESEARCH_ONLY',
        'customerReady':False,'commercialPromotionAllowed':False,
        'newIndependentHoldoutAccuracy':False,
        'noIndependentAsOfAircraftOrPublishedScheduleReceipts':True,
        'originalSource':{'staticInputColumns':list(FEATURES)},
        'algorithmFamilies':list(FAMILIES),'heads':{}}
    extensions={'logistic_sgd':'.npz','lightgbm':'.txt','catboost':'.cbm','xgboost':'.json'}
    for h in HEADS:
        report['heads'][h]={'models':{}}
        for key in FAMILIES:
            name=h+'-'+key+extensions[key]
            content[name]=(h+key).encode()
            report['heads'][h]['models'][key]={
                'modelFile':name,'modelSha256':hashlib.sha256(content[name]).hexdigest(),
                'noTailOrDynamicPostflightPredictors':True,
                'customerReady':False,'calibrationInterceptOnly':.4}
    content['report.json']=json.dumps(report).encode()
    path=Path(tmp)/'fake.zip'
    with ZipFile(path,'w',ZIP_DEFLATED) as z:
        for k,v in content.items():z.writestr(k,v)
    return path,hashlib.sha256(content['report.json']).hexdigest(),content


class StaticWeightsReadbackTests(unittest.TestCase):
    def row(self):
        return [{'carrier':'AA','origin':'ORD','dest':'LAX','route':'ORD-LAX',
            'month':'4','dow':'2','hour':'12','hourbin':'3','distancebin':'4'}]

    def test_original_report_pin_eight_model_hashes_and_tamper_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            z,sha,files=fixture(tmp)
            contents,report,categories=read_verified_bundle(z,sha)
            self.assertEqual(set(contents),ARTIFACT_FILES)
            self.assertEqual(sum(len(v['models']) for v in report['heads'].values()),8)
            self.assertEqual(len(categories),9)
            with self.assertRaisesRegex(ValueError,'TRUST_PIN_REPORT_SHA_MISMATCH'):
                read_verified_bundle(z,'0'*64)
            with self.assertRaisesRegex(ValueError,'EXPECTED_REPORT_SHA_REQUIRED'):
                read_verified_bundle(z,'notsha')
            modified=dict(files);modified['cancellation-lightgbm.txt']=b'bad model'
            with ZipFile(z,'w',ZIP_DEFLATED) as archive:
                for k,v in modified.items():archive.writestr(k,v)
            with self.assertRaisesRegex(ValueError,'FITTED_MODEL_SHA'):
                read_verified_bundle(z,sha)

    def test_zip_extra_path_or_missing_model_never_extracted(self):
        with tempfile.TemporaryDirectory() as tmp:
            z,sha,contents=fixture(tmp)
            for case in (dict(contents,**{'../attack':b'ignored'}),
                {k:v for k,v in contents.items() if k!='material_60-xgboost.json'}):
                with ZipFile(z,'w',ZIP_DEFLATED) as archive:
                    for k,v in case.items():archive.writestr(k,v)
                with self.assertRaisesRegex(ValueError,'UNEXPECTED_OR_MISSING_FILES'):
                    read_verified_bundle(z,sha)

    def test_exact_train_only_order_and_prohibited_future_customer_fields(self):
        x,missing=encode_train_dictionary(
            [{f:'2' for f in FEATURES},{f:'NEVER_SEEN' for f in FEATURES}],
            {f:['1','2','3'] for f in FEATURES})
        self.assertEqual(x.shape,(2,27))
        self.assertEqual(x.nnz,9)
        np.testing.assert_array_equal(x[0].indices,np.arange(1,27,3))
        self.assertEqual(missing[1],list(FEATURES))
        validated_rows(self.row())
        for field,val in [('hourbin','4'),('route','BAD'),('month','00'),
            ('hour','24'),('distancebin','-1'),('dest','ORD')]:
            bad=copy.deepcopy(self.row());bad[0][field]=val
            with self.subTest(field=field),self.assertRaises(ValueError):
                validated_rows(bad)
        for extra in ({'actual_tail':'N123'},{'cancelled':1},{'PNR':'FAKE'}):
            bad=copy.deepcopy(self.row());bad[0].update(extra)
            with self.assertRaisesRegex(ValueError,'STATIC_FEATURES_ONLY'):
                validated_rows(bad)

    def test_saved_intercept_shift_and_invalid_probabilities(self):
        p=np.array([.001,.5,.99])
        np.testing.assert_allclose(calibrated(p,.4),expit(logit(p)+.4))
        for p in (np.array([-1.]),np.array([2.]),np.array([np.nan])):
            with self.assertRaises(ValueError):calibrated(p,.4)


if __name__=='__main__':unittest.main()
