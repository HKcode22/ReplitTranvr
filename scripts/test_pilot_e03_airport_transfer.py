import unittest
import pandas as pd
from pilot_e03_airport_transfer import select_month,validate_roles
class Transfer(unittest.TestCase):
    def frame(self,m):
        return pd.DataFrame({'date':[m+'-10']*6,'identity':[m+str(i) for i in range(6)],
            'origin':['STL','ORD','BWI','PHX','JFK','SFO'],'cancellation':[0,1,0,1,1,0]})
    def test_selection_label_independent_and_held_origin_excluded(self):
        d=self.frame('2025-01')
        # Identity ordering puts BWI in broader sample after hub rows.
        d.loc[2,'identity']='a';d.loc[3,'identity']='b'
        d.loc[:1,'identity']=['z1','z2']
        d.loc[4:,'identity']=['c','d']
        a=select_month(d,'2025-01',2,2,2)
        b=select_month(d.assign(cancellation=1-d.cancellation),'2025-01',2,2,2)
        for k in a:self.assertEqual(a[k].identity.tolist(),b[k].identity.tolist())
        self.assertEqual(set(a['BROAD'].origin),{'BWI','PHX'})
        self.assertEqual(set(a['SIX_HUB'].origin),{'STL','ORD'})
        cal=select_month(self.frame('2026-01'),'2026-01',2,2,2)['CAL']
        x=select_month(self.frame('2026-02'),'2026-02',2,2,2)
        dev=pd.concat(x.values(),ignore_index=True)
        validate_roles(a,cal,dev)
        with self.assertRaises(ValueError):validate_roles({**a,'BROAD':a['BROAD'].assign(origin='JFK')},cal,dev)
        with self.assertRaises(ValueError):select_month(self.frame('2026-04'),'2026-04',2,2,2)
if __name__=='__main__':unittest.main()
