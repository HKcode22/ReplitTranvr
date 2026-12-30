#!/usr/bin/env python3
"""Read-only verified E04 source-mask native-weight study; no provider reads/fits."""
import argparse,hashlib,json,math,zipfile
from pathlib import Path
PIN='e5f0bd9d47c39566903f72d10ad3839dbc52df09ef1ffe266f7110e22b34eedd'
ID=18206423232
MONTHS=[f'2025-{m:02d}' for m in range(1,13)]+['2026-01','2026-02','2026-03']
HEADS=('cancellation','material_60')
BASE='JOINT_NATIVE_NAN'
WITH='JOINT_EXPLICIT_SUPPORT'
MASKS=('origin_faa_present_proxy','peer_faa_present_proxy',
 'origin_metar_present_proxy','peer_metar_present_proxy',
 'destination_metar_present_proxy','origin_faa_and_metar_proxy')
TREE_KEYS=('split_feature=','threshold=','leaf_value=',
           'internal_value=','split_gain=','shrinkage=')
def need(ok,reason):
 if not ok:raise ValueError('E04_SOURCE_MASK_ARTIFACT_HOLD: '+reason)
def digest(b):return hashlib.sha256(b).hexdigest()
def require_tree_equal(native,additional,expected_base=76):
 """Exact matching tree decisions; the six extra source-mask columns never split."""
 a=native.decode('utf-8').splitlines();b=additional.decode('utf-8').splitlines()
 def line(s,p):return [x for x in s if x.startswith(p)]
 an=line(a,'feature_names=');bn=line(b,'feature_names=')
 need(len(an)==len(bn)==1,'ambiguous native feature-name metadata')
 names_a=an[0].split('=',1)[1].split()
 names_b=bn[0].split('=',1)[1].split()
 need(len(names_a)==expected_base and len(names_b)==expected_base+len(MASKS)
      and names_b[:expected_base]==names_a
      and names_b[expected_base:]==list(MASKS),'unexpected native feature roster')
 need(len(line(a,'Tree='))==len(line(b,'Tree='))==300,'unexpected saved tree count')
 for key in TREE_KEYS:
  aa,bb=line(a,key),line(b,key)
  need(len(aa)==len(bb)==300 and aa==bb,'tree mismatch: '+key)
 split=[int(v) for s in line(b,'split_feature=') for v in s.split('=',1)[1].split()]
 need(bool(split) and all(0<=v<expected_base for v in split),'explicit availability mask used in a tree')
 return {'nativeTreesPerModel':300,'originalNumericAndCategoricalFeatures':expected_base,
  'addedSourceMasks':len(MASKS),'newMaskSplitCount':0,
  'treeStructureIdentical':True,'featureMetadataDiffers':True}
def verify(path):
 p=Path(path)
 need(p.is_file() and 0<p.stat().st_size<30000000,'unavailable or oversize ZIP')
 raw=p.read_bytes()
 need(digest(raw)==PIN,'pinned downloaded artifact ZIP SHA mismatch')
 names={'report.json','bts-receipts.json','metar-receipts.json'}
 for head in HEADS:
  names|={head+'/report.json',head+'/partial-fit-receipts.json',
          head+'/'+BASE+'.txt',head+'/'+WITH+'.txt'}
 with zipfile.ZipFile(p) as z:
  infos=z.infolist()
  need(len(infos)==len(names) and {i.filename for i in infos}==names and
       all(not i.is_dir() and 0<i.file_size<12000000 for i in infos),
       'ZIP member inventory or bounded size changed')
  top=json.loads(z.read('report.json'))
  need(top.get('schema')=='travnr-e04-source-support-matched-ablation-v1' and
       top.get('status')=='MATCHED_HISTORICAL_RESEARCH' and
       top.get('originalE06RosterVerified') is True and
       top.get('sourceMonths')==MONTHS and top.get('actualModelFitCount')==4 and
       top.get('originalBtsMonths')==15 and top.get('originalMetarStationMonths')==90 and
       top.get('sourceMasks')==list(MASKS) and
       top.get('sourceMaskIsProxyOnly') is True and
       top.get('sourceMaskUsesOutcomeLabels') is False and
       top.get('sourcePopulationIsSampled') is True and
       top.get('sixHubEligibleCensusEstablished') is False,
       'reconstructed source/roster/fitting study scope changed')
  for key in ('historicalReceiverReceiptVerified','historicalScheduleAsOfVerified',
       'sourceMasksCertifyNoRestrictions','independentHoldoutEvaluated',
       'developmentUsedForSelection','protectedMonthsOpened','customerReady','promotionAllowed'):
   need(top.get(key) is False,'unsafe scientific permission flag '+key)
  need(top.get('supportEligibility',{}).get('sourceSupportPassed') is True and
       len(top['supportEligibility'].get('validContrastFamilies',[]))>=2,
       'predeclared source family contrast failed')
  assert top.get('cohortIdentitySha256')
  bts=json.loads(z.read('bts-receipts.json'))['records']
  metar=json.loads(z.read('metar-receipts.json'))['records']
  need([r['month'] for r in bts]==MONTHS and len(metar)==90 and
       all(r.get('sourceSelectionUsesLabels') is False for r in bts) and
       all(r.get('historicalReceiverTimeQualified') is False for r in metar),
       'original source receipts not completed or source claims escalated')
  out={}
  for head,events,calculated in [('cancellation',1124,341),('material_60',5584,1331)]:
   group=top.get('targets',{}).get(head)
   d=json.loads(z.read(head+'/report.json'))
   part=json.loads(z.read(head+'/partial-fit-receipts.json'))
   need(group==d and d.get('actualModelFitCount')==2 and
        len(d.get('fits',[]))==2 and part.get('fits')==d['fits'] and
        part.get('actualModelFitCount')==2 and
        d.get('knownRowsByRole')=={'train':314050,'calibration':26126,'development':51878} and
        d.get('customerReady') is False and d.get('promotionAllowed') is False,
        'target receipt, fit or fixed role mismatch')
   fits={f['name']:f for f in d['fits']}
   need(set(fits)=={BASE,WITH} and
        all(f['nativeReloadParity'] is True and f['fitRows']==314050 for f in fits.values()),
        'four native fit provenance receipts invalid')
   weights={}
   for variant in (BASE,WITH):
    content=z.read(head+'/'+variant+'.txt')
    need(digest(content)==fits[variant]['sha256'],'native saved weight digest differs')
    weights[variant]=content
   structure=require_tree_equal(weights[BASE],weights[WITH])
   need(len(fits[BASE]['features'])==76 and len(fits[WITH]['features'])==82 and
        fits[WITH]['features'][:76]==fits[BASE]['features'] and
        fits[WITH]['features'][76:]==list(MASKS),
        'model fit feature metadata changed')
   scores=d.get('metrics')
   need(isinstance(scores,dict) and set(scores)=={BASE,WITH} and
        scores[BASE]==scores[WITH] and
        scores[BASE]['calibrated'].get('rows')==51878 and
        scores[BASE]['calibrated'].get('positives')==events,
        'raw/calibrated performance difference or changed role')
   paired=d.get('pairedSupportMinusNative',{})
   need(paired.get('dateBlocks')==59 and paired.get('replicates')==320 and
        paired.get('catboostMinusNodeBrierPoint')==0 and
        paired.get('interval95')==[0,0] and
        paired.get('notProspective') is True and paired.get('noPromotion') is True,
        'nonzero Brier paired difference or leaked prospective claim')
   caps=d.get('capacity',{}).get('capacities',{})
   need(set(caps)=={'0.05','0.1','0.2'},'review budget grid changed')
   for share in caps:
    x=caps[share]
    need(x.get('scheduledFlights')==51878 and x.get('knownPositiveEvents')==events and
         x['models'][BASE]==x['models'][WITH],
         'captured review outcome changed for matched source masks')
   need(caps['0.1']['models'][BASE]['caughtKnownEvents']==calculated,
        'previous original E04 known-positive review capture differs')
   out[head]={'nativeWeightShas':{name:fits[name]['sha256'] for name in (BASE,WITH)},
              'nativeModelFits':2,'tree':structure,
              'calibratedBrier':scores[BASE]['calibrated']['brier'],
              'rocAuc':scores[BASE]['calibrated']['rocAuc'],
              'averagePrecision':scores[BASE]['calibrated']['averagePrecision'],
              'ece':scores[BASE]['calibrated']['ece'],
              'developmentPositiveEvents':events,'reviewCapturedAt10Pct':calculated,
              'calibratedMetricAndReviewComparisonsIdentical':True}
  return {'status':'E04_EXPLICIT_SOURCE_FLAGS_ZERO_INCREMENT_VERIFIED',
          'pinnedSourceArtifactId':ID,'originalArchiveSha256':PIN,
          'actualNativeFitCount':4,'newBaseModelServingWeights':0,
          'originalSourceMonths':15,'originalMetarStationMonths':90,
          'previousE06CohortVerified':True,'exposedEvaluationRows':51878,
          'heads':out,'newSourceMaskSplitCount':0,'improvementOverNativeMissingness':False,
          'developmentUsedForSelection':False,'qualifiedLiveOriginalClocks':False,
          'commercialProviderRightsVerified':False,'customerReady':False,
          'modelPromotionAllowed':False}
if __name__=='__main__':
 q=argparse.ArgumentParser();q.add_argument('zip',type=Path);q.add_argument('--output',type=Path,required=True)
 v=q.parse_args();result=verify(v.zip)
 v.output.write_text(json.dumps(result,sort_keys=True,indent=2,allow_nan=False)+'\n')
 print('E04_NATIVE_SUPPORT_MASK_ZERO_GAIN_VERIFIED',json.dumps(result,sort_keys=True,allow_nan=False))
