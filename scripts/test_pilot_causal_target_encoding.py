import unittest
from pilot_causal_target_encoding import asof_category_rates
class CausalTargetEncodingTests(unittest.TestCase):
    def row(self,k,cut,pub,y,cat='ORD'):
        return dict(key=k,category=cat,cutoffUtc=cut,
                    labelPublishedDurableUtc=pub,label=y)
    def test_future_calendar_training_labels_never_encode_past_or_same_day(self):
        labels=[
            self.row('march','2026-03-04T14:00:00Z','2026-04-10T00:00:00Z',1),
            self.row('jan','2026-01-02T14:00:00Z','2026-02-10T00:00:00Z',0),
        ]
        query=[
          dict(key='early',category='ORD',cutoffUtc='2026-02-01T00:00:00Z'),
          dict(key='march-test',category='ORD',cutoffUtc='2026-03-20T00:00:00Z'),
          dict(key='before-march-publish',category='ORD',cutoffUtc='2026-04-10T00:00:00Z'),
          dict(key='later',category='ORD',cutoffUtc='2026-04-11T00:00:00Z'),
          dict(key='unknown',category='ATL',cutoffUtc='2026-04-11T00:00:00Z')
        ]
        o=asof_category_rates(labels,query,prior=0.2,strength=10)
        self.assertEqual([x['trainingLabelsPublishedBeforeCutoff'] for x in o],[0,1,1,2,0])
        self.assertAlmostEqual(o[0]['encodedRisk'],0.2)
        self.assertAlmostEqual(o[1]['encodedRisk'],2/11)
        self.assertAlmostEqual(o[2]['encodedRisk'],2/11)
        self.assertAlmostEqual(o[3]['encodedRisk'],3/12)
        self.assertAlmostEqual(o[4]['encodedRisk'],0.2)
        self.assertFalse(any(x['customerReady'] for x in o))
    def test_undocumented_label_publication_and_future_leaks_refused(self):
        q=[dict(key='a',category='ORD',cutoffUtc='2026-06-01T12:00:00Z')]
        r=self.row('x','2026-01-01T10:00:00Z','2026-02-01T00:00:00Z',1)
        for invalid in [{**r,'labelPublishedDurableUtc':None},
                        {**r,'labelPublishedDurableUtc':'2026-01-01T09:00:00Z'},
                        {**r,'label':None},{**r,'label':0.5}]:
            with self.assertRaisesRegex(ValueError,'CAUSAL_ENCODING_REFUSED'):
                asof_category_rates([invalid],q)
        with self.assertRaisesRegex(ValueError,'no labels in validation'):
            asof_category_rates([r],[{**q[0],'label':1}])
        with self.assertRaisesRegex(ValueError,'repeated train'):
            asof_category_rates([r,r],q)
    def test_no_same_time_peek_and_no_unknown_later_label_inference(self):
        tr=[self.row('one','2026-01-01T12:00:00Z',
          '2026-02-10T12:00:00Z',1)]
        q=[dict(key='same',category='ORD',cutoffUtc='2026-02-10T12:00:00Z')]
        self.assertEqual(asof_category_rates(tr,q)[0]['trainingLabelsPublishedBeforeCutoff'],0)
        self.assertEqual(asof_category_rates(tr,[{**q[0],
          'cutoffUtc':'2026-02-10T12:00:01Z'}])[0]['trainingLabelsPublishedBeforeCutoff'],1)
if __name__=='__main__':unittest.main()
