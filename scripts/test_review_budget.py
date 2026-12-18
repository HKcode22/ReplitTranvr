import unittest
from review_budget import evaluate_review_budget
class ReviewBudgetTest(unittest.TestCase):
    def test_same_day_budget_and_missing_score_rejection(self):
        days=["A"]*4+["B"]*4
        y=[1,0,0,0,0,1,0,0]
        r=evaluate_review_budget(days,y,{"good":[.9,.1,.2,.3,.1,.9,.3,.2],"bad":[.1,.9,.2,.3,.9,.1,.3,.2]},(.25,))
        b=r["rates"]["0.25"]
        self.assertEqual(b["reviews"],2)
        self.assertEqual(b["rankers"]["good"]["captured"],2)
        self.assertEqual(b["rankers"]["bad"]["missed"],2)
        self.assertEqual(b["random_expected_captured"],.5)
        with self.assertRaises(ValueError):
            evaluate_review_budget(days,y,{"bad":[None]*8})
if __name__=="__main__":unittest.main()
