#!/usr/bin/env python3
"""Verify published 15-month BTS original-origin source census and durable aggregate.

Consumes only previously completed GitHub Actions aggregate artifact and tracked
aggregate JSON. Never reads raw BTS rows, original identifiers or protected labels.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
from zipfile import ZipFile

ARTIFACT_SHA='218b43f84195208ba6fe78845c67d9155c8cf8d2911990758f4f01c792821fad'
MONTHS=[f'2025-{i:02d}' for i in range(1,13)]+['2026-01','2026-02','2026-03']
HUBS={'ATL','DEN','DFW','LAX','ORD','STL'}
SCHEMA='travnr-pilot-e04-original-bts-source-origin-identity-evidence-v1'

def require(ok,what):
    if not ok:raise ValueError('E04_ORIGINAL_BTS_CENSUS_HOLD: '+what)
def whole(v):return type(v) is int and v>=0

def verify_month(raw,stored):
    """No individual flight or outcome fields; source SHA and aggregate only."""
    require(isinstance(raw,dict) and isinstance(stored,dict),'monthly receipt object')
    c=raw.get('originHubCensus')
    require(isinstance(c,dict),'original hub census missing')
    require(raw.get('month')==stored.get('month') and
            raw.get('sourceSha256')==stored.get('btsCsvSha256') and
            len(str(raw.get('sourceSha256','')))==64 and
            raw.get('sourceSelectionUsesLabels') is False and
            raw.get('originalBtsSourceIdentityCensusEstablished') is True and
            raw.get('fullAllProviderScheduleCensusEstablished') is False and
            raw.get('historicalReceiverClockVerified') is False and
            raw.get('customerReady') is False and
            raw.get('promotionAllowed') is False,
            'original monthly provenance or source approval changed')
    require(c.get('scope')=='ALL_ORIGINAL_ELIGIBLE_SCHEDULE_IDENTITIES_BEFORE_RESERVOIR' and
            c.get('countedBeforeSampling') is True and
            c.get('sourceOutcomeSelectionPerformed') is False and
            c.get('sourceAsOfReceiptVerified') is False and
            c.get('allProviderSourcesCovered') is False,
            'original population sample/as-of scope changed')
    by=c.get('byHub')
    e=stored.get('perOriginDistinct')
    require(isinstance(by,dict) and set(by)==HUBS and
            isinstance(e,dict) and set(e)==HUBS,
            'original hub inventory changed')
    n=0;u=0;d=0
    for hub in HUBS:
        r=by[hub]
        require(isinstance(r,dict) and
                all(whole(r.get(k)) for k in
                  ('eligibleOriginalRows','distinctOriginalIdentities','repeatedOriginalRows')) and
                r['eligibleOriginalRows']==r['distinctOriginalIdentities']+r['repeatedOriginalRows'] and
                r['distinctOriginalIdentities']==e[hub],
                'original hub identity conservation or durable mismatch '+hub)
        n+=r['eligibleOriginalRows'];u+=r['distinctOriginalIdentities'];d+=r['repeatedOriginalRows']
    require(n==c.get('eligibleOriginalHubRows')==stored.get('originalEligibleOriginRows') and
            u==c.get('distinctOriginalHubIdentities')==stored.get('distinctOriginalOriginIdentities') and
            d==c.get('repeatedOriginalHubRows')==stored.get('repeatedOriginalOriginRows') and
            whole(raw.get('nationallyEligibleSourceRows')) and
            whole(raw.get('originalSourceRowsScanned')) and
            n<=raw['nationallyEligibleSourceRows']<=raw['originalSourceRowsScanned'],
            'original monthly denominator or source conservation')
    return n,u,d

def verify_archive(archive,evidence):
    archive=Path(archive);evidence=Path(evidence)
    require(archive.is_file() and 0<archive.stat().st_size<5_000_000,
            'missing or excessive original archive')
    require(hashlib.sha256(archive.read_bytes()).hexdigest()==ARTIFACT_SHA,
            'pinned original census artifact SHA mismatch')
    with ZipFile(archive) as z:
        require(len(z.infolist())==1 and z.namelist()==['report.json'] and
                z.infolist()[0].file_size<1_000_000,
                'original archive unexpected files')
        raw=json.loads(z.read('report.json'))
    stored=json.loads(evidence.read_text())
    require(raw.get('status')=='ORIGINAL_BTS_SOURCE_CENSUS_COMPLETE' and
            raw.get('completedMonths')==raw.get('expectedMonths')==15 and
            raw.get('sourceMonths')==MONTHS and
            stored.get('sourceMonths')==MONTHS and
            stored.get('schema')==SCHEMA and
            stored.get('sourceCommit')=='330a167753c324e488b8e8f72c677d461d3a32bd' and
            stored.get('originalCensusArtifactId')==18154180525 and
            stored.get('originalCensusArchiveSha256')==ARTIFACT_SHA,
            'original census completeness or durable source identity')
    require(raw.get('originalBtsSourceIdentityCensusEstablished') is True and
            raw.get('fullAllProviderScheduleCensusEstablished') is False and
            raw.get('historicalScheduleAsOfVerified') is False and
            raw.get('independentProspectiveOutcomeVerified') is False and
            raw.get('customerReady') is False and raw.get('promotionAllowed') is False,
            'original census scope or release permission changed')
    require(all(stored.get(k) is False for k in
       ('sourceOutcomeSelectionPerformed','protectedMonthsOpened',
        'fullAllProviderScheduleCensusEstablished','historicalScheduleAsOfVerified',
        'historicalReceiverClockVerified','independentProspectiveEvaluation',
        'customerReady','promotionAllowed')),
        'durable evidence promotes unsupported source or customer claims')
    months=raw.get('monthReceipts');saved=stored.get('monthlyEvidence')
    require(isinstance(months,list) and isinstance(saved,list) and len(months)==len(saved)==15 and
            [x.get('month') for x in months]==MONTHS and
            [x.get('month') for x in saved]==MONTHS,'15-month ordered receipt inventory')
    sums=[0,0,0]
    for row,entry in zip(months,saved):
        counts=verify_month(row,entry)
        sums=[a+b for a,b in zip(sums,counts)]
    require(tuple(sums)==(1892037,1892037,0) and
            raw.get('eligibleOriginalHubRows')==stored.get('originalEligibleSixOriginRows')==sums[0] and
            raw.get('distinctOriginalHubIdentities')==stored.get('distinctOriginalSixOriginIdentities')==sums[1] and
            raw.get('repeatedOriginalHubRows')==stored.get('repeatedOriginalSixOriginRows')==sums[2],
            'full original source count mismatch')
    p=raw.get('perOrigin');q=stored.get('perOriginDistinct')
    require(isinstance(p,dict) and isinstance(q,dict) and set(p)==set(q)==HUBS and
            all(p[k].get('distinctOriginalIdentities')==q[k] and
                p[k].get('repeatedOriginalRows')==0 for k in HUBS) and
            sum(q.values())==1892037,
            'original per-origin durable count mismatch')
    require(stored.get('nationalOriginalEligibleSourceRows')==
            sum(x['nationallyEligibleSourceRows'] for x in months)==8672760 and
            stored.get('historicalSampledSixOriginRows')==392054 and
            stored.get('historicalNationalReservoirRows')==1800000 and
            math.isclose(stored.get('historicalSampledToOriginalDistinctFraction',-1),
                         392054/1892037,rel_tol=0,abs_tol=1e-12),
            'sampled versus original population context changed')
    return {'status':'PINNED_E04_ORIGINAL_BTS_SIX_ORIGIN_CENSUS_VERIFIED',
      'sourceMonths':15,'originalEligibleHubIdentities':sums[1],
      'perOrigin':q,'repeatedOriginalRows':0,
      'sampledE04Rows':392054,'sampledShare':392054/1892037,
      'fullAllProviderCensus':False,'sourceAsOfVerified':False,
      'independentFutureOutcomes':False,'customerReady':False,'promotionAllowed':False}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('original_zip',type=Path)
    p.add_argument('saved_json',type=Path)
    args=p.parse_args()
    print(json.dumps(verify_archive(args.original_zip,args.saved_json),sort_keys=True,indent=2))
