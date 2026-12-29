#!/usr/bin/env python3
"""E04 full original BTS origin identity census, no training or paid sources.

Uses exactly the previously studied 15 published BTS CSV byte hashes. Public
originals are processed one month at a time in a temporary directory; only
aggregate source receipts are retained in the CI artifact. No protected months.
"""
import argparse
import json
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from download_bts import fetch, validate_cached_source, cached_csv_matches

MONTHS=tuple(f'2025-{m:02d}' for m in range(1,13))+('2026-01','2026-02','2026-03')
HUBS=('STL','ORD','ATL','DEN','DFW','LAX')
# Pinned exact original BTS CSV hashes from E04 source artifact 18148758218.
SOURCE_SHA={
 '2025-01':'d7c7d59452cad1215d9605e8ff350a4bad7282750765084fe57928a5ad275453',
 '2025-02':'fd6b7aa423cfe89be9d8dfa9374ffe23e6d42ea306b710b58313dba0ca0cfa0e',
 '2025-03':'ba031a484a67f743869bc1284a09fa1de61cf35a6da010e87674a3dc128590d0',
 '2025-04':'1124d8e68633acc2aeff5e1f1994a6bdc90af18370aa0440ad8bcbd2928f3307',
 '2025-05':'644c6d36949a7d563b7dc44a3f5fe4091edfcf12384b7b1cd89324536e57f5f8',
 '2025-06':'a5b0b743e01ea5c06fe721f4435923cab6ffc400b714823b614e187a2bea833e',
 '2025-07':'8e1889b42eb9a78bad273d7bb415305e4fe86af4d154fe40203484c402081eb5',
 '2025-08':'8300437f9b545871a3914fe33e4855fa15e3237c6aa3f6996d7e3f34abe6167f',
 '2025-09':'6b189acc187fcb51deb4821f12b87ab68b43a1ea2a34e3bb073a8fd807b1120b',
 '2025-10':'1162446fa628fd43729e28f5741bd1ad5b2a8012deace8efff6595c69f1b3070',
 '2025-11':'6d6d63f3bb312a6695d4a8b17958bc47e4e71fdf7396ec882c9c9a61faa6efc2',
 '2025-12':'ed0a645562652fe2d816fbcb13ba46df6e3306344d9c4728c7ce5fe57bbd0db5',
 '2026-01':'1eee85bd4987075472df721c6f97e11c68d8db5b8af3a81179afb8f95a06111e',
 '2026-02':'c499d998f6feaf27c6a23a8e1111ba84610e9eddb9ac110af965967f60f52647',
 '2026-03':'3909fa18d3a8f7eee680b5065eae3776007692ee9175cfccc2c53ae37adac4cc'
}
assert set(MONTHS)==set(SOURCE_SHA)

def role(month):
    if month not in MONTHS:
        raise ValueError('E04 origin census: protected/unapproved original source month')
    return 'train' if month.startswith('2025-') else ('calibration' if month=='2026-01' else 'development')

def review_month(month, receipt):
    """Conserve original-source hub counts, never infer world-population coverage."""
    expected=SOURCE_SHA[month]  # fail before any source access for unknown months
    c=receipt.get('originHubCensus',{})
    totals=c.get('byHub')
    if (receipt.get('schema')!='travnr-e04-full-original-bts-origin-hub-census-v1'
        or receipt.get('month')!=month or receipt.get('split')!=role(month)
        or receipt.get('sourceSha256')!=expected
        or receipt.get('sourceSelectionUsesLabels') is not False
        or receipt.get('originalBtsSourceIdentityCensusEstablished') is not True
        or receipt.get('fullAllProviderScheduleCensusEstablished') is not False
        or receipt.get('historicalReceiverClockVerified') is not False
        or receipt.get('independentOutcomeVerified') is not False
        or receipt.get('customerReady') is not False
        or receipt.get('promotionAllowed') is not False
        or c.get('scope')!='ALL_ORIGINAL_ELIGIBLE_SCHEDULE_IDENTITIES_BEFORE_RESERVOIR'
        or c.get('countedBeforeSampling') is not True
        or c.get('sourceOutcomeSelectionPerformed') is not False
        or c.get('originHubs')!=list(HUBS)
        or c.get('sourceAsOfReceiptVerified') is not False
        or c.get('allProviderSourcesCovered') is not False
        or not isinstance(totals,dict) or set(totals)!=set(HUBS)):
        raise ValueError('E04 origin census provenance/scope mismatch '+month)
    for x in ('originalSourceRowsScanned','nationallyEligibleSourceRows'):
        if type(receipt.get(x)) is not int or receipt[x]<0:
            raise ValueError('E04 missing scanned original counter '+x)
    for hub, q in totals.items():
        if (not isinstance(q,dict) or set(q)!=
            {'eligibleOriginalRows','distinctOriginalIdentities','repeatedOriginalRows'} or
            any(type(v) is not int or v<0 for v in q.values()) or
            q['distinctOriginalIdentities']+q['repeatedOriginalRows']!=q['eligibleOriginalRows']):
            raise ValueError('E04 hub denominator/dedup mismatch '+hub)
    for key, name in (
        ('eligibleOriginalHubRows','eligibleOriginalRows'),
        ('distinctOriginalHubIdentities','distinctOriginalIdentities'),
        ('repeatedOriginalHubRows','repeatedOriginalRows')):
        if type(c.get(key)) is not int or c[key]!=sum(q[name] for q in totals.values()):
            raise ValueError('E04 aggregate origin census mismatch '+key)
    if not (0<=c['distinctOriginalHubIdentities']<=c['eligibleOriginalHubRows']
            <=receipt['nationallyEligibleSourceRows']
            <=receipt['originalSourceRowsScanned']):
        raise ValueError('E04 original hub/national source denominator mismatch')
    return c

def summary(receipts):
    if not isinstance(receipts,list) or len(receipts)>len(MONTHS):
        raise ValueError('E04 bounded source inventory required')
    if [r.get('month') for r in receipts] != list(MONTHS[:len(receipts)]):
        raise ValueError('E04 source month sequence mismatch')
    reviewed=[review_month(r['month'],r) for r in receipts]
    totals={hub:{key:sum(x['byHub'][hub][key] for x in reviewed)
                 for key in ('eligibleOriginalRows','distinctOriginalIdentities','repeatedOriginalRows')}
            for hub in HUBS}
    return {
        'schema':'travnr-e04-original-bts-origin-source-census-v1',
        'status':'ORIGINAL_BTS_SOURCE_CENSUS_COMPLETE' if len(receipts)==15 else 'PARTIAL_ORIGINAL_BTS_SOURCE_CENSUS_HOLD',
        'sourceMonths':list(MONTHS), 'completedMonths':len(receipts),
        'expectedMonths':len(MONTHS),'monthReceipts':receipts,
        'eligibleOriginalHubRows':sum(x['eligibleOriginalRows'] for x in totals.values()),
        'distinctOriginalHubIdentities':sum(x['distinctOriginalIdentities'] for x in totals.values()),
        'repeatedOriginalHubRows':sum(x['repeatedOriginalRows'] for x in totals.values()),
        'perOrigin':totals,
        'originalBtsSourceIdentityCensusEstablished':len(receipts)==15,
        'fullAllProviderScheduleCensusEstablished':False,
        'historicalScheduleAsOfVerified':False,
        'independentProspectiveOutcomeVerified':False,
        'customerReady':False, 'promotionAllowed':False,
    }

def write(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    temp=path.with_suffix('.json.part')
    temp.write_text(json.dumps(data,indent=2,sort_keys=True,allow_nan=False)+'\n')
    temp.replace(path)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('out',type=Path)
    args=ap.parse_args()
    out=args.out
    out.mkdir(parents=True,exist_ok=True)
    receipts=[]
    for month in MONTHS:
        role(month)  # before fetch
        year,number=map(int,month.split('-'))
        with tempfile.TemporaryDirectory(prefix='pilot-e04-original-hub-') as td:
            tmp=Path(td)
            entry=fetch(year,number,tmp)
            validate_cached_source(entry,year,number)
            if (entry['csv_sha256']!=SOURCE_SHA[month] or
                not cached_csv_matches(entry,tmp)):
                raise ValueError('E04 pinned original BTS source bytes differ: '+month)
            receipt=tmp/'origin-census.json'
            subprocess.run(['node','--max-old-space-size=4096',
                'scripts/e04-origin-census-month.mjs',month,
                str(tmp/entry['csv_file']),entry['csv_sha256'],str(receipt)],
                check=True)
            record=json.loads(receipt.read_text())
            review_month(month,record)
            receipts.append({**record,'btsSourceUrl':entry['source_url'],
                             'originalZipSha256':entry['zip_sha256']})
            result=summary(receipts)
            result['reviewedUtc']=datetime.now(timezone.utc).isoformat()
            write(out/'report.json',result)
            print('E04_SOURCE_ORIGIN_CENSUS_PROGRESS',month,
                  record['originHubCensus']['distinctOriginalHubIdentities'],flush=True)
    final=summary(receipts)
    if final['status']!='ORIGINAL_BTS_SOURCE_CENSUS_COMPLETE':
        raise ValueError('E04 census incomplete')
    print('E04_ORIGINAL_BTS_ORIGIN_CENSUS_COMPLETE',
          json.dumps({k:final[k] for k in
             ('eligibleOriginalHubRows','distinctOriginalHubIdentities',
              'repeatedOriginalHubRows','perOrigin')},sort_keys=True),flush=True)

if __name__=='__main__':
    main()
