import unittest
import pilot_shortlist_page as pg
def prediction(n,p,live=True,flight=None):
    return {"kind":"prediction","id":f"AA|{flight or n}|ORD|ATL|2027-01-03T18:00:00Z","madeAt":"2027-01-03T15:30:00Z","schedDep":"2027-01-03T18:00:00Z","liveStatusUsed":live,
        "probabilities":{"material_60":p},"reasons":{"material_60":[{"factor":"The incoming flight","effect":"raises risk","strength":1}]}}
class PageTests(unittest.TestCase):
    def test_page_ranks_warns_and_escapes(self):
        out=pg.page([prediction(1,.05),prediction(2,.62,False,"<script>")],"2027-01-03")
        self.assertLess(out.index("62%"),out.index("5%</td>"));self.assertIn("simpler model used",out);self.assertIn("&lt;script&gt;",out);self.assertNotIn("<script>",out)
        self.assertIn("The incoming flight raises risk",out);self.assertIn("No predictions",pg.page([],"2027-01-03"))
if __name__=="__main__":unittest.main()
