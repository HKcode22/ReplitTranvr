import unittest
from audit_pilot_e09_origin_missing_cancel_bank import check_features,BANK
class AuditTests(unittest.TestCase):
 def test_feature_inventory(self):
    peer=["carrier","origin","peer_count"]
    check_features(peer,peer,"CATBOOST_PEER")
    check_features(peer+list(BANK),peer,"CATBOOST_PEER_BANK")
    for features in (peer+list(BANK)+["retained_origin_notices24"],peer+list(BANK[:-1]),peer+list(reversed(BANK))):
        with self.assertRaises(ValueError):check_features(features,peer,"CATBOOST_PEER_BANK")
if __name__=="__main__":unittest.main()
