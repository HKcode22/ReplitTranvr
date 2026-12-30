#!/usr/bin/env python3
"""Source-free E04 native original-source mask: forgery and tree tests."""
import os,tempfile,unittest
from pathlib import Path
from audit_pilot_e04_source_support_archive import (
 PIN,MASKS,need,require_tree_equal,verify)
def model(extra=False,mask_split=False,changed_leaf=False):
 names='x '+(' '.join(MASKS) if extra else '')
 parts=['feature_names='+names.rstrip()]
 for i in range(300):
  parts.extend(['Tree='+str(i),
    'split_feature='+('1' if extra and mask_split and i==3 else '0'),
    'threshold=0.5000',
    'leaf_value='+('9' if extra and changed_leaf and i==3 else '0.1'),
    'internal_value=0.2',
    'split_gain=0.3',
    'shrinkage=1'])
 return ('\n'.join(parts)+'\n').encode('utf-8')
class SourceMaskArtifactTest(unittest.TestCase):
 def test_exact_identity_with_metadata_extra_unused_flags(self):
  result=require_tree_equal(model(),model(extra=True),expected_base=1)
  self.assertEqual(result['newMaskSplitCount'],0)
  self.assertTrue(result['treeStructureIdentical'])
  self.assertEqual(result['nativeTreesPerModel'],300)
 def test_mask_split_and_changed_tree_refused(self):
  for challenger in (model(extra=True,mask_split=True),model(extra=True,changed_leaf=True),
      model(extra=True).replace(b'destination_metar_present_proxy',b'fake_availability_flag___')):
   with self.subTest(challenger=challenger[-30:]):
    with self.assertRaisesRegex(ValueError,'E04_SOURCE_MASK_ARTIFACT_HOLD'):
     require_tree_equal(model(),challenger,expected_base=1)
 def test_missing_or_false_sha_zip_holds(self):
  with tempfile.TemporaryDirectory() as tmp:
   f=Path(tmp)/'source.zip'
   with self.assertRaisesRegex(ValueError,'unavailable'):verify(f)
   f.write_bytes(b'not a zipped source')
   with self.assertRaisesRegex(ValueError,'SHA mismatch'):verify(f)
  self.assertEqual(len(PIN),64)
  self.assertEqual(len(MASKS),6)
 def test_real_pinned_artifact_if_supplied(self):
  path=os.getenv('PILOT_E04_SUPPORT_PINNED_ZIP')
  if not path:self.skipTest('Positive exact archive readback occurs in source-only CI')
  result=verify(path)
  self.assertEqual(result['actualNativeFitCount'],4)
  self.assertEqual(result['newSourceMaskSplitCount'],0)
  self.assertFalse(result['modelPromotionAllowed'])
  self.assertFalse(result['customerReady'])
  self.assertEqual(set(result['heads']),{'cancellation','material_60'})
if __name__=='__main__':unittest.main()
