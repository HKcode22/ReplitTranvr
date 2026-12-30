import unittest
from pilot_e07_early_individual_catboost import validate_recipe,FIELDS,FAA,NET_FAA
class RecipeTests(unittest.TestCase):
    def test_peer_origin_exclusion(self):
        validate_recipe("PEER_SPECIALIST",list(FIELDS)+list(NET_FAA))
        validate_recipe("DROPOUT_FULL",list(FIELDS)+list(FAA)+list(NET_FAA))
        for mode,cols in [("PEER_SPECIALIST",list(FIELDS)+list(FAA)+list(NET_FAA)),("DROPOUT_FULL",list(FIELDS)),("UNKNOWN",list(FIELDS)+list(NET_FAA))]:
            with self.assertRaises(ValueError):validate_recipe(mode,cols)
if __name__=="__main__":unittest.main()
