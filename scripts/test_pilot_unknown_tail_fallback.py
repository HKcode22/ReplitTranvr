"""Source-first no-tail model competition: synthetic contract regression only.
This is NOT a claim of predictive model accuracy or genuine BTS source training.
"""
import copy
import unittest
import tempfile
from pathlib import Path
import hashlib
import numpy as np
import pandas as pd
from pilot_unknown_tail_fallback import (FEATURES,HEADS,ALGORITHMS,
    validate_source,fit_train_only_encoder,fitted_model,save_model,digest)


def manifest(rows):
    months=[*(f'2024-{m:02d}' for m in range(1,4)),
            *(f'2025-{m:02d}' for m in range(1,13)),
            *(f'2026-{m:02d}' for m in range(1,7))]
    return {'status':'LARGE_SCHEDULE_FIRST_RESEARCH_ONLY',
        'selection':'EQUAL_MONTH_CAP_RESERVOIR_BEFORE_OUTCOME_ELIGIBILITY; NOT POPULATION_PROPORTIONAL',
        'holdoutExported':False,'customerReady':False,'codeSha':'a'*40,
        'months':months,'parts':rows.groupby('split').size().to_dict(),
        'sources':[{'month':month,'sha256':'b'*64,'sampledRows':1,'rawRows':10}
                   for month in months]}


def sample():
    data=[]
    for i,(date,role) in enumerate((('2024-01-03','history'),
        ('2025-02-03','train'),('2025-05-07','train'),
        ('2026-01-03','calibration'),('2026-02-05','calibration'),
        ('2026-04-03','comparison'),('2026-05-05','comparison'))):
        f=dict(carrier='AA',origin='ORD',dest='LAX',route='ORD-LAX',
            month=str(int(date[5:7])),dow=str(i%7),hour='12',
            hourbin='3',distancebin='4')
        data.append(dict(split=role,date=date,identity=hashlib.sha256(str(i).encode()).hexdigest(),
            **f,cancellation=i%2,material_60=i%2))
    return pd.DataFrame(data)[['split','date','identity',*FEATURES,*HEADS]]


class UnknownTailTests(unittest.TestCase):
    def test_source_calendar_role_and_separate_label_families(self):
        rows=sample(); out=validate_source(rows,manifest(rows),'a'*40)
        self.assertEqual(out['sourceMonths'],21)
        self.assertFalse(out['retrospectiveBtsSchedulePublicationAtT2T6Proven'])
        self.assertTrue(out['noActualTailOrFutureSourceFields'])
        self.assertEqual(out['staticInputColumns'],list(FEATURES))
        changed=rows.copy();changed.loc[4,'material_60']=None
        validate_source(changed,manifest(changed),'a'*40) # unknown remains unknown
        changed.loc[1,'cancellation']=1
        changed.loc[1,'material_60']=0
        with self.assertRaisesRegex(ValueError,'Cancellation'):validate_source(changed,manifest(changed),'a'*40)

    def test_reject_hindsight_duplicated_identity_wrong_clock_and_source(self):
        base=sample();m=manifest(base)
        cases=[]
        for column,value in [('tail','N123XX'),('actual_gate_out',15),('forecast_at_T2',0.5)]:
            a=base.copy();a[column]=value;cases.append((a,m))
        a=base.copy();a.loc[1,'identity']=a.loc[0,'identity'];cases.append((a,m))
        a=base.copy();a.loc[5,'split']='train';cases.append((a,m))
        a=base.copy();a.loc[5,'date']='2026-07-02';cases.append((a,m))
        a=base.copy();a.loc[5,'route']='ORD-XXX';cases.append((a,m))
        a=base.copy();a.loc[0,'month']='10';cases.append((a,m))
        for changed,manifest_ in cases:
            with self.subTest(columns=list(changed.columns), dates=changed['date'].tolist()),self.assertRaises(ValueError):
                validate_source(changed,manifest_,'a'*40)
        with self.assertRaisesRegex(ValueError,'SHA mismatch'):
            validate_source(base,m,'c'*40)
        mm=copy.deepcopy(m);mm['months']=['2026-10']
        with self.assertRaisesRegex(ValueError,'calendar'):
            validate_source(base,mm,'a'*40)
        mm=copy.deepcopy(m);mm['holdoutExported']=True
        with self.assertRaisesRegex(ValueError,'holdout'):
            validate_source(base,mm,'a'*40)

    def test_train_only_category_fit_unseen_airport_and_no_dynamic_inputs(self):
        train=pd.DataFrame([{k:str(i) for k in FEATURES} for i in range(8)])
        val=train.iloc[:1].copy();val.loc[0,'origin']='UNSEEN_AFTER_TRAIN'
        e=fit_train_only_encoder(train)
        self.assertNotIn('UNSEEN_AFTER_TRAIN',e.categories_[1])
        self.assertEqual(e.transform(val).shape[1],e.transform(train).shape[1])
        with self.assertRaisesRegex(ValueError,'ONLY approved'):
            fit_train_only_encoder(train.assign(actual_tail='N7'))

    def test_all_four_real_model_family_types_are_instantiable_and_seeded(self):
        self.assertEqual(len(ALGORITHMS),4)
        for name in ALGORITHMS:
            model=fitted_model(name)
            self.assertIsNotNone(model)
        with self.assertRaisesRegex(ValueError,'Unapproved'):
            fitted_model('fake-model')

    def test_research_weights_are_saved_without_peer_model_overwrite(self):
        rng=np.random.default_rng(20261222)
        x=rng.normal(size=(100,4));y=np.asarray([i%2 for i in range(100)])
        model=fitted_model('logistic_sgd')
        model.fit(x,y)
        with tempfile.TemporaryDirectory() as tmp:
            path,sha=save_model(model,'logistic_sgd',Path(tmp),'cancellation')
            self.assertTrue(path.exists())
            self.assertEqual(sha,digest(path))
            self.assertEqual(len(sha),64)
            self.assertTrue(path.name.startswith('cancellation-'))
            with np.load(path,allow_pickle=False) as result:
                self.assertEqual(result['coef'].shape[1],4)

if __name__=='__main__':unittest.main()
