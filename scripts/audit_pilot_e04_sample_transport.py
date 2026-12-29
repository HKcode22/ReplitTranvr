#!/usr/bin/env python3
"""E04 source-only retrospective BTS six-origin sample transport diagnostic.

Checks the exact retained model-study source receipts against the original BTS
population audit. Does NOT use outcomes, original flight lines, personal data,
source issue clocks, or fit/promote models. Output is DESCRIPTIVE, not an
unreviewed calibration or propensity-correction instruction.
"""
import argparse
import hashlib
import json
import math
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

RICH_ZIP_SHA256='c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63'
SOURCE_CENSUS_ZIP_SHA256='218b43f84195208ba6fe78845c67d9155c8cf8d2911990758f4f01c792821fad'
HUBS=('ATL','DEN','DFW','LAX','ORD','STL')
MONTHS=tuple(f'2025-{month:02d}' for month in range(1,13))+('2026-01','2026-02','2026-03')
ROLES={'train':MONTHS[:12],'calibration':MONTHS[12:13],'development':MONTHS[13:]}
CENSUS_SCHEMA='travnr-pilot-e04-original-bts-source-origin-identity-evidence-v1'

def require(value,message):
    if not value:raise ValueError('E04_SOURCE_SAMPLE_TRANSPORT_HOLD: '+message)
def integer(value):
    return type(value) is int and value>=0
def pinned(path,pin,max_bytes=8000000):
    p=Path(path)
    require(p.is_file() and 0<p.stat().st_size<max_bytes,'pinned archive missing or oversized')
    require(hashlib.sha256(p.read_bytes()).hexdigest()==pin,'archived source SHA-256 mismatch')
    return p

def original_and_sample_counts(sample,census):
    """Return exact group counts only after ALL 15 original source hashes match."""
    require(sample.get('completed')==sample.get('expected')==15 and
        len(sample.get('records',[]))==15 and
        census.get('schema')==CENSUS_SCHEMA and
        census.get('sourceMonths')==list(MONTHS) and
        census.get('originalCensusArchiveSha256')==SOURCE_CENSUS_ZIP_SHA256 and
        census.get('sourceOutcomeSelectionPerformed') is False and
        census.get('fullAllProviderScheduleCensusEstablished') is False and
        census.get('historicalScheduleAsOfVerified') is False and
        census.get('historicalReceiverClockVerified') is False and
        census.get('independentProspectiveEvaluation') is False and
        census.get('promotionAllowed') is False and
        census.get('customerReady') is False,
        '15-month source completeness, original frame or authority changed')
    rows=sample['records']; originals=census.get('monthlyEvidence')
    require(isinstance(originals,list) and len(originals)==15 and
        [x.get('month') for x in originals]==list(MONTHS) and
        [x.get('month') for x in rows]==list(MONTHS),
        'month ordering or original source receipts changed')
    cells=[]
    national=0
    for record,original in zip(rows,originals):
        month=record['month']
        role=next((role for role,months in ROLES.items() if month in months),None)
        require(record.get('split')==role and
            record.get('sourceSha256')==record.get('csv_sha256')==
                original.get('btsCsvSha256') and
            type(record.get('sourceSha256')) is str and len(record['sourceSha256'])==64 and
            record.get('samplingFrame')=='CAPPED_NATIONAL_RESERVOIR_BEFORE_SIX_HUB_FILTER' and
            record.get('sourcePopulationIsSampled') is True and
            record.get('sixHubEligibleCensusEstablished') is False and
            record.get('sourceSelectionUsesLabels') is False and
            record.get('nationalMonthlySampleCap')==120000 and
            integer(record.get('nationalEligibleScheduleRows')) and
            integer(record.get('rawRows')) and
            record['nationalEligibleScheduleRows']<=record['rawRows'] and
            record['rawRows']-record['nationalEligibleScheduleRows']<=1 and
            integer(record.get('sampledNationalSchedules')) and
            record['sampledNationalSchedules']<=min(120000,record['rawRows']),
            'sample source identity/split and label independence '+month)
        r=record.get('hubCounts')
        o=original.get('perOriginDistinct')
        require(isinstance(r,dict) and isinstance(o,dict) and
            set(r)==set(o)==set(HUBS) and
            record.get('selectedSixHubSchedules')==sum(r.values()) and
            original.get('originalEligibleOriginRows')==sum(o.values()) and
            original.get('distinctOriginalOriginIdentities')==sum(o.values()) and
            original.get('repeatedOriginalOriginRows')==0 and
            original.get('originalEligibleOriginRows')<=record['rawRows'],
            'per-month original source hub conservation '+month)
        require(record.get('selectedSixHubSchedules')<=record['sampledNationalSchedules'],
            'sample original national reservoir bound '+month)
        for hub in HUBS:
            s,n=r[hub],o[hub]
            require(integer(s) and integer(n) and 0<s<=n,
                    'invalid or empty six-hub month sample '+month+' '+hub)
            cells.append({'month':month,'role':role,'origin':hub,
              'retained':s,'originalEligible':n,'retainedShare':s/n,
              'descriptiveExpansionWeight':n/s})
        national+=record['nationalEligibleScheduleRows']
    require(national==census.get('nationalOriginalEligibleSourceRows')==8672760 and
        sum(v['originalEligible'] for v in cells)==
          census.get('originalEligibleSixOriginRows')==
          census.get('distinctOriginalSixOriginIdentities')==1892037 and
        sum(v['retained'] for v in cells)==
          census.get('historicalSampledSixOriginRows')==392054,
        'original 15-month source population and selected sample receipts')
    by_origin={hub:sum(v['originalEligible'] for v in cells if v['origin']==hub) for hub in HUBS}
    require(by_origin==census.get('perOriginDistinct'),
            'original per-origin source inventory changed')
    return cells

def audit(sample,census):
    cells=original_and_sample_counts(sample,census)
    total_sample=sum(c['retained'] for c in cells)
    total_original=sum(c['originalEligible'] for c in cells)
    # Kish nominal descriptive ESS for frequency-weighted observations. It is
    # NOT a cluster-robust ESS, outcome metric or prospective confidence bound.
    squared=sum(c['originalEligible']**2/c['retained'] for c in cells)
    ess=total_original**2/squared
    tv=sum(abs(c['retained']/total_sample-c['originalEligible']/total_original)
           for c in cells)/2
    group={}
    for role in ROLES:
        ss=sum(c['retained'] for c in cells if c['role']==role)
        nn=sum(c['originalEligible'] for c in cells if c['role']==role)
        group[role]={'sampled':ss,'originalEligible':nn,'retainedShare':ss/nn}
    require([group[x]['sampled'] for x in ROLES]==[314050,26126,51878] and
            [group[x]['originalEligible'] for x in ROLES]==[1529675,117937,244425],
            'frozen train/calibration/development source role mismatch')
    ordered=sorted(cells,key=lambda v:(v['retainedShare'],v['month'],v['origin']))
    require(0<ess<=total_sample and 0<=tv<=1,
            'weighted descriptive count invalid')
    return {
        'status':'E04_BTS_HISTORICAL_SOURCE_SAMPLE_TRANSPORT_DESCRIPTIVE_ONLY',
        'sourceMonths':len(MONTHS),'originMonthStrata':len(cells),
        'source':'ORIGINAL_BTS_SIX_ORIGIN_SCHEDULE_IDENTITIES_ONLY',
        'originalEligible':total_original,'retained':total_sample,
        'overallRetainedShare':total_sample/total_original,
        'unweightedRetentionBySourceRole':group,
        'minRetentionCell':ordered[0],'maxRetentionCell':ordered[-1],
        'nominalStratumExpansionEffectiveN':ess,
        'nominalWeightESSFraction':ess/total_sample,
        'sampleVsOriginalStratumTotalVariation':tv,
        'perStratum':cells,
        'weightsAppliedToModel':False,'labelBasedSamplingClaim':False,
        'asIssuedScheduleVerified':False,'sourceReceiptClockVerified':False,
        'originalOutcomeGeneralizationEstablished':False,
        'independentProspectiveValidation':False,
        'customerReady':False,'promotionAllowed':False
    }

def audit_archives(rich_zip,census_json):
    z=pinned(rich_zip,RICH_ZIP_SHA256)
    with ZipFile(z) as inp:
        infos=[x for x in inp.infolist() if x.filename=='bts-receipts.json']
        require(len(infos)==1 and infos[0].file_size<100000 and
                len(inp.infolist())==15,'pinned E04 source artifact inventory')
        records=json.loads(inp.read('bts-receipts.json'))
    path=Path(census_json)
    require(path.is_file() and 0<path.stat().st_size<120000,'durable census report missing')
    census=json.loads(path.read_bytes())
    require(census.get('originalE04SampleArtifactId')==18148758218 and
            census.get('originalCensusArtifactId')==18154180525,
            'cross-archive original source custody')
    return audit(records,census)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('pinned_rich_zip',type=Path)
    p.add_argument('durable_original_census_json',type=Path)
    p.add_argument('--output',type=Path)
    args=p.parse_args()
    report=audit_archives(args.pinned_rich_zip,args.durable_original_census_json)
    rendered=json.dumps(report,sort_keys=True,indent=2)+'\n'
    if args.output:args.output.write_text(rendered)
    else:print(rendered,end='')
