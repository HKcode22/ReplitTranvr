#!/usr/bin/env python3
"""Read-only full-parquet data-quality/cutoff risk audit for the *actual* peer FAA
operational sources. No raw FAA text, aircraft identifiers, customer data,
claims of historical live receipt, model fitting, or paid provider writes.
"""
import argparse, hashlib, json
from pathlib import Path

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def audit(events, plans, event_path, plan_path):
    import pandas as pd
    required_events={'apt','fam','kind','sig','start','end','avg','mx','staff','wx','vol'}
    required_plans={'sig','apt','lvl','after'}
    if not required_events.issubset(events.columns) or not required_plans.issubset(plans.columns):
        raise ValueError('Original teammate FAA historical event/plan columns missing')
    if len(events)==0 or len(plans)==0:
        raise ValueError('Empty committed FAA operational archive')
    sig=pd.to_datetime(events['sig'],utc=True,errors='coerce')
    start=pd.to_datetime(events['start'],utc=True,errors='coerce')
    end=pd.to_datetime(events['end'],utc=True,errors='coerce')
    psig=pd.to_datetime(plans['sig'],utc=True,errors='coerce')
    event_src=events[['apt','fam','kind','sig']].astype(str)
    # The derived team Parquet has no original advisory ID. Two different
    # actions/start/end intervals at the same airport, family and signed minute
    # cannot be deterministically ordered. Count conflicting groups instead
    # of silently picking the last Parquet row as the latest truth.
    action=events[['apt','fam','sig','kind','start','end']].astype('string').fillna('<MISSING>')
    distinct_actions=action.drop_duplicates()
    per_signed_minute=distinct_actions.groupby(['apt','fam','sig'],dropna=False).size()
    ambiguous_minutes=int((per_signed_minute>1).sum())
    exact_repeated_actions=int(len(action)-len(distinct_actions))
    isknown=start.notna()&end.notna()
    impossible=(isknown&(end<start))
    claimed_before_valid=(sig.notna()&start.notna()&(sig<=start))
    data={
      "schema":"travnr-pilot-authentic-committed-faa-dataset-quality-v1",
      "status":"MEASURED_REAL_COMMITTED_DERIVED_FAA_DATA_NO_ASOF_RECEIPT",
      "events":{"path":str(event_path),"sha256":sha(event_path),"rows":int(len(events)),
        "airports":int(events.apt.nunique()),
        "sourceClaimedSignatureMissing":int(sig.isna().sum()),
        "firstClaimedSignature":sig.min().isoformat() if sig.notna().any() else None,
        "lastClaimedSignature":sig.max().isoformat() if sig.notna().any() else None,
        "families":{str(k):int(v) for k,v in events.fam.value_counts().items()},
        "kinds":{str(k):int(v) for k,v in events.kind.value_counts().items()},
        "missingOriginalProgramStart":int(start.isna().sum()),
        "missingOriginalProgramEnd":int(end.isna().sum()),
        "missingEitherOriginalProgramBound":int((~isknown).sum()),
        "knownEndBeforeStart":int(impossible.sum()),
        "signatureNoLaterThanProgramStart":int(claimed_before_valid.sum()),
        "missingAverageDelay":int(pd.to_numeric(events['avg'],errors='coerce').isna().sum()),
        "missingMaximumDelay":int(pd.to_numeric(events['mx'],errors='coerce').isna().sum()),
        "repeatAirportFamilyKindSignature":int(event_src.duplicated().sum()),
        "ambiguousAirportFamilyClaimedIssueMinuteGroups":ambiguous_minutes,
        "repeatedIdenticalDerivedActionRows":exact_repeated_actions,
        "sourceAdvisoryIdMissingSoSameMinuteCannotBeOrdered":True,
        "monthlyClaimedSignatureRows":{str(k):int(v) for k,v in
          sig.dt.strftime('%Y-%m').value_counts().sort_index().items()}},
      "plans":{"path":str(plan_path),"sha256":sha(plan_path),"rows":int(len(plans)),
        "airports":int(plans.apt.nunique()),"missingClaimedSignature":int(psig.isna().sum()),
        "signatureMin":psig.min().isoformat() if psig.notna().any() else None,
        "signatureMax":psig.max().isoformat() if psig.notna().any() else None,
        "levelCounts":{str(k):int(v) for k,v in plans.lvl.value_counts().items()},
        "repeatAirportIssueLevel":int(plans[['sig','apt','lvl']].astype(str).duplicated().sum())},
      "originalFAAArchiveCoverageForEveryFlightNotVerified":True,
      "missingEventIsNotProofOfNoNASConstraint":True,
      "missingProgramBoundsShouldNotBeSilentlyImputedAsThreeHourRealEvent":True,
      "ambiguousSameMinuteFAAAdvisoryMustNotBeSilentlyChosen":True,
      "historicalOriginalReceptionBeforePredictionTimeProved":False,
      "historicalCustomerCommercialRightsVerified":False,
      "sourceJoinedToActualPassengerRecord":False,
      "independentAsOfFeatureFitCompleted":False,
      "modelQualityLiftCalculated":False,
      "customerReady":False,
    }
    return data

def main():
    import pandas as pd
    a=argparse.ArgumentParser()
    a.add_argument('--out',required=True,type=Path)
    x=a.parse_args()
    if x.out.exists() or x.out.suffix!='.json' or '..' in x.out.parts:
        raise SystemExit('Refuse unsafe JSON output/overwrite')
    root=Path('research/model-showdown/round2/data')
    ep=root/'faa_events.parquet';pp=root/'faa_plans.parquet'
    if not ep.is_file() or not pp.is_file():
        raise SystemExit('Cannot audit missing original committed peer FAA Parquets')
    result=audit(pd.read_parquet(ep),pd.read_parquet(pp),ep,pp)
    x.out.parent.mkdir(parents=True,exist_ok=True)
    x.out.write_text(json.dumps(result,indent=2)+'\n')
    print('REAL_MAHID_FAA_DERIVED_OPERATIONAL_SOURCE_DQ',json.dumps({
        'eventRows':result['events']['rows'],'planRows':result['plans']['rows'],
        'fam':result['events']['families'],'missingProgramBounds':
        result['events']['missingEitherOriginalProgramBound'],
        'duplicateAirportFamilyIssue':result['events']['repeatAirportFamilyKindSignature'],
        'ambiguousAirportFamilyClaimedIssueMinuteGroups':
           result['events']['ambiguousAirportFamilyClaimedIssueMinuteGroups'],
        'repeatedIdenticalDerivedActionRows':
           result['events']['repeatedIdenticalDerivedActionRows'],
        'eventSha256':result['events']['sha256'],
        'planSha256':result['plans']['sha256'],
        'originalHistoricalReceiptQualified':False,'actualModelLiftCalculated':False
    }))
if __name__=='__main__':main()
