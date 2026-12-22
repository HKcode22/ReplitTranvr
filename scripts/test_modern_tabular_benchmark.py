import json,unittest,tempfile,hashlib
from pathlib import Path
from modern_tabular_benchmark import verified_rows,FIELDS,HEADS,positive_training_weight,all_scheduled_reviewer_budget
def row(date,part,idn,reference=False):
 fields=dict(carrier='AA',origin='STL',dest='BOS',route='STL-BOS',month=str(int(date[5:7])),
             dow='1',hour='6',hourbin='1',distancebin='4')
 d={'split':part,'date':date,'identity':idn*64,'fields':fields,
    'labels':dict.fromkeys(HEADS,0)}
 if reference:d['nodeReference']=dict.fromkeys(HEADS,.15)
 return d
class ModernInputTests(unittest.TestCase):
 def valid(self):
  source=[{'filename':'bts_2024_01.csv','sha256':'a'*64,'rawRows':100}]
  audit={'parsed':4}
  m={'status':'DEVELOPMENT_SOURCE_COHORT_ONLY','sourceSha256':source,'sourceAudit':audit,
    'sourceSelectionMode':'SCHEDULE_ONLY_ALL_OUTCOMES','holdoutOutcomes':'SEALED',
    'holdoutExported':False,'cohort':{'train':1,'calibration':1,'comparison':1,'sealed':1}}
  r={'sourceSha256':source,'sourceAudit':audit,'cohort':{
    'train':1,'calibration':1,'comparison':1,'holdout':{'rows':1,'outcomes':'SEALED'}}}
  rows=[row('2024-01-02','train','a'),row('2024-02-02','calibration','b'),row('2024-03-02','comparison','c',True)]
  return m,r,rows
 def run_input(self,m,r,rows):
  with tempfile.TemporaryDirectory() as d:
   c=Path(d)/'cohort';c.mkdir()
   (c/'cohort.json').write_text(json.dumps(m))
   (c/'development.jsonl').write_text(''.join(json.dumps(x)+'\n' for x in rows))
   p=Path(d)/'report.json';p.write_text(json.dumps(r))
   return verified_rows(c,p)
 def test_source_first_pretrain_gate(self):
  m,r,rows=self.valid()
  got,q,_=self.run_input(m,r,rows)
  self.assertEqual(len(got),3);self.assertTrue(q['sourceLeakageGatePassed'])
  self.assertTrue(q['noProtectedAprilOutcomes'])
 def test_actual_public_six_part_schedule_key_is_normalized_to_hash(self):
  m,r,rows=self.valid()
  date=rows[0]['date'];rows[0]['identity']=f'{date}|AA|124|STL|BOS|0630'
  got,quality,_=self.run_input(m,r,rows)
  self.assertEqual(len(got[0]['identity']),64)
  self.assertNotIn('|',got[0]['identity'])
  m,r,rows=self.valid();rows[0]['identity']=f'{date}|AA|124|XXX|BOS|0630'
  with self.assertRaisesRegex(ValueError,'inconsistent'):self.run_input(m,r,rows)
  m,r,rows=self.valid();rows[0]['identity']=f'{date}|AA|124|STL|BOS|2530'
  with self.assertRaisesRegex(ValueError,'inconsistent'):self.run_input(m,r,rows)
 def test_reject_hidden_hindsight_future_unknown_bad_identity_and_split(self):
  for field,change in [('hindsight',lambda a:a[0]['fields'].update(actual_tail='N123')),
    ('protected',lambda a:a[2].update(date='2024-04-02')),
    ('duplicate',lambda a:a[1].update(identity=a[0]['identity'])),
    ('wrong_reference',lambda a:a[0].update(nodeReference={})),
    ('wrong_route',lambda a:a[2]['fields'].update(route='SFO-BOS'))]:
   m,r,rows=self.valid();change(rows)
   with self.subTest(field=field),self.assertRaises(ValueError):self.run_input(m,r,rows)
 def test_refuse_manifest_holdout_or_source_mismatch(self):
  m,r,rows=self.valid();m['holdoutExported']=True
  with self.assertRaises(ValueError):self.run_input(m,r,rows)
  m,r,rows=self.valid();r['sourceSha256']=[]
  with self.assertRaises(ValueError):self.run_input(m,r,rows)
if __name__=='__main__':unittest.main()

class RareEventObjectiveTests(unittest.TestCase):
 def test_train_only_weight_is_bounded_and_label_order_invariant(self):
  y=[0]*99+[1]
  self.assertEqual(positive_training_weight(y),8.)
  self.assertEqual(positive_training_weight(list(reversed(y))),8.)
  self.assertEqual(positive_training_weight([0]*20+[1]*20),1.)
  for invalid in ([0]*30,[1]*30,[0,None]+[1]*40):
   with self.assertRaises(ValueError):positive_training_weight(invalid)
 def test_daily_budget_includes_unknown_outcomes_without_false_reviews(self):
  dates=['2024-03-01']*10+['2024-03-02']*10
  ids=[f'{i:064x}' for i in range(20)]
  targets=[1,None]+[0]*8+[0]*9+[1]
  scores={'A':[1.,.9]+[.1]*8+[.1]*9+[.99],
          'B':[.8,1.]+[.1]*8+[.1]*9+[.99]}
  r=all_scheduled_reviewer_budget(dates,ids,targets,scores)
  one=r['capacities']['0.1']
  self.assertEqual(one['reviewSlots'],2)
  self.assertEqual(one['knownEvents'],2)
  self.assertEqual(one['unknownOutcomes'],1)
  self.assertEqual(one['rankers']['A']['caughtKnownEvents'],2)
  self.assertEqual(one['rankers']['B']['unknownOutcomeReviews'],1)
  self.assertEqual(one['rankers']['B']['caughtKnownEvents'],1)
  self.assertEqual(one['rankers']['B']['knownNonEventReviews'],0)
  self.assertAlmostEqual(one['expectedUniformRandomKnownCaptures'],.2)
  self.assertTrue(r['noModelChosenUsingComparisonOutcomes'])
 def test_refuse_same_service_duplicate_bad_probability_and_unknown_as_false(self):
  dates=['2024-03-01']*2
  ids=['a'*64,'b'*64]
  for labelcase,vals in [('bad-label',[False,1]),('bad-value',[2,1])]:
   with self.subTest(labelcase=labelcase),self.assertRaises(ValueError):
    all_scheduled_reviewer_budget(dates,ids,vals,{'x':[.2,.3]})
  for badids,badprobs in [([ids[0],ids[0]],[.2,.3]),(ids,[1.1,.2]),(ids,[float('nan'),.2])]:
   with self.assertRaises(ValueError):
    all_scheduled_reviewer_budget(dates,badids,[1,None],{'x':badprobs})
