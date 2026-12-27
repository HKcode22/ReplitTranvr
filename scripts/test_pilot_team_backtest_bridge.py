import unittest,tempfile
from pathlib import Path
from hashlib import sha256
from pilot_team_backtest_bridge import *
class Bridge(unittest.TestCase):
    def test_key(self):
        k=team_key('2026-02-01','AA','007','ORD','LAX',495)
        self.assertEqual(k,sha256(b'2026-02-01|AA|007|ORD|LAX|0815').hexdigest())
        self.assertNotEqual(k,team_key('2026-02-01','AA','7','ORD','LAX',495))
        with self.assertRaises(ValueError):team_key('2026-04-01','AA','7','ORD','LAX',495)
    def test_scope_chronology_and_coverage(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);r=root/'r.csv';p=root/'p.csv';q=root/'q.csv'
            keys=[team_key('2026-02-01','AA',str(i),'ORD','LAX',480) for i in range(3)]
            write_csv(r,('key','date','material_60','carrier','origin'),[(k,'2026-02-01',y,'AA','ORD') for k,y in zip(keys,[1,0,''])])
            write_csv(p,KEYS,[(k,'2026-02-01',v) for k,v in zip(keys,[.8,.1,''])])
            write_csv(q,KEYS,[(k,'2026-02-01',v) for k,v in zip(keys,[.7,.2,.9])])
            m={'schema':SCHEMA,'target':'material_60','horizonMinutes':None,'scope':SCOPE_STATIC,'fitThrough':'2025-10-31','calibrationThrough':'2026-01-31','modelArtifactSha256':'a'*64,'predictionSha256':sha(p),'rosterSha256':sha(r),'trainingPrevalence':.1}
            n={**m,'scope':SCOPE_PROXY,'horizonMinutes':120,'predictionSha256':sha(q)}
            result=compare(r,{'static':(p,m),'peer':(q,n)},120)
            self.assertEqual(result['commonKnown'],2)
            self.assertEqual(result['models']['static']['abstentions'],1)
            self.assertFalse(result['customerReady'])
            for patch in [{'fitThrough':'2026-08-31','calibrationThrough':'2026-09-30'},{'target':'dot'},{'horizonMinutes':120},{'predictionSha256':'0'*64}]:
                with self.assertRaises(ValueError):compare(r,{'static':(p,{**m,**patch})})
            with self.assertRaises(ValueError):compare(r,{'static':(p,m),'peer':(q,n)},360)
            p.write_text('key,date,p\n'+keys[0]+',2026-02-01,.5\n')
            with self.assertRaises(ValueError):compare(r,{'static':(p,{**m,'predictionSha256':sha(p)})})
    def test_mixed_date_parquet_preserves_matched_roster(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            roster_path, peer_path, output = (
                root / 'roster.csv', root / 'peer.parquet', root / 'scores.csv'
            )
            keys = [team_key('2026-02-01', 'AA', flight, 'ORD', 'LAX', 480)
                    for flight in ('007', '7', '99')]
            write_csv(roster_path, ('key', 'date', 'material_60', 'carrier', 'origin'),
                      [(key, '2026-02-01', 1, 'AA', 'ORD') for key in keys])
            peer = pd.DataFrame([
                ('2026-01-31', 'AA007', .1),
                ('2026-02-01', 'AA007', .8),
                ('2026-02-01', 'AA7', .7),
                ('2026-02-01', 'AA7', .6),
                ('2026-02-01', 'AA123', .2),
                ('2026-04-01', 'AA007', .9),
            ], columns=['flight_date', 'flight', 'p']).assign(
                carrier='AA', origin='ORD', dest='LAX', dep_min=480
            )
            peer.to_parquet(peer_path, index=False)
            receipt = adapt_peer(peer_path, roster_path, output)
            self.assertEqual(receipt['outsideComparisonDateRows'], 2)
            self.assertEqual(receipt['outsideRosterRows'], 3)
            self.assertEqual(receipt['duplicateKeysQuarantined'], 1)
            self.assertEqual(receipt['matched'], 1)
            scores = list(read_csv(output, KEYS))
            self.assertEqual([row['key'] for row in scores], keys)
            self.assertEqual(float(scores[0]['p']), .8)
            self.assertEqual([row['p'] for row in scores[1:]], ['', ''])

            peer.loc[0, 'flight_date'] = '2026-01-31T12:00:00'
            peer.to_parquet(peer_path, index=False)
            rejected_output = root / 'rejected.csv'
            with self.assertRaisesRegex(ValueError, 'midnight civil date'):
                adapt_peer(peer_path, roster_path, rejected_output)
            self.assertFalse(rejected_output.exists())

if __name__=='__main__':unittest.main()
