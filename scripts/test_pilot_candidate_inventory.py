import unittest
import pilot_candidate_inventory as inv,pilot_connection_risk as conn
class InventoryTests(unittest.TestCase):
    def test_every_saved_candidate_verifies(self):
        rows=inv.inventory();self.assertTrue(rows);self.assertEqual([r for r in rows if r["problems"]],[])
    def test_saved_connection_table_answers(self):
        table=conn.load_table(inv.ROOT/"pilot-x65-connection"/"table.json");self.assertTrue(table)
if __name__=="__main__":unittest.main()
