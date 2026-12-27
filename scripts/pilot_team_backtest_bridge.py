#!/usr/bin/env python3
"""Private local interchange for a shared, same-flight Material60 backtest.

Score the actual frozen schedule candidate without refitting. A static reference
does not become a trained T24/T6/T2 model. Historical proxies and claimed
rolling-origin fit dates are not verified live receipts or independent holdout.
"""
import argparse,csv,hashlib,json,math,re
from datetime import date
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_portable_material60 import load_bundle,replay,FIELDS,EXPECTED_COHORT
from pilot_six_hub_methistory import cohort
from pilot_combined_target_evaluation import grade,roster_review_capacity
from compare_family_catboost import paired_day_ci

PIN='fc92a326213de9b9166f684addd3b0edf2cc5e36b1ffd64936232264f5ac5f0e'
START='2026-02-01';END='2026-03-31'
SCHEMA='travnr-team-matched-backtest-interchange-v1'
KEYS=('key','date','p')
META=('schema','target','horizonMinutes','scope','fitThrough','calibrationThrough',
      'modelArtifactSha256','predictionSha256','rosterSha256','trainingPrevalence')
SCOPE_STATIC='STATIC_SCHEDULE_REFERENCE'
SCOPE_PROXY='HISTORICAL_HORIZON_PROXY'
def need(ok,msg):
    if not ok:raise ValueError('TEAM_BACKTEST_REFUSED: '+msg)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def hexsha(s):return isinstance(s,str) and re.fullmatch('[0-9a-f]{64}',s) is not None
def iso(s):return isinstance(s,str) and date.fromisoformat(s).isoformat()==s
def write_json(path,x):
    with path.open('x',encoding='utf8') as f:json.dump(x,f,indent=2,allow_nan=False);f.write('\n')
def write_csv(path,header,rows):
    with path.open('x',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(header);w.writerows(rows)
def read_csv(path,header):
    with path.open(newline='',encoding='utf8') as f:
        rd=csv.DictReader(f);need(rd.fieldnames==list(header),'Exact interchange columns')
        for row in rd:
            need(set(row)==set(header) and all(isinstance(v,str) for v in row.values()),'Malformed row')
            yield row
def team_key(day,carrier,flight_number,origin,dest,dep_min):
    # Match the actual Node BTS identity contract, not a guessed flight-number
    # join. No stripping leading zeros or coercion of flight identifiers.
    need(iso(day) and START<=day<=END,'Date outside this exposed comparison')
    need(isinstance(carrier,str) and re.fullmatch('[A-Z0-9]{2,3}',carrier) is not None and
        isinstance(flight_number,str) and re.fullmatch('[0-9]{1,6}',flight_number) is not None,
        'Explicit source carrier and exact flight-number string')
    need(all(isinstance(x,str) and re.fullmatch('[A-Z]{3}',x) for x in (origin,dest)) and origin!=dest,
        'Route identity')
    need(type(dep_min) is int and 0<=dep_min<1440,'Departure minute')
    s='|'.join([day,carrier,flight_number,origin,dest,f'{dep_min//60:02d}{dep_min%60:02d}'])
    return hashlib.sha256(s.encode()).hexdigest()
def label(s):
    need(s in ('','0','1'),'Invalid normalized outcome')
    return None if s=='' else int(s)
def roster(path):
    out={}
    for r in read_csv(path,('key','date','material_60','carrier','origin')):
        k=r['key'];d=r['date']
        need(hexsha(k) and k not in out and iso(d) and START<=d<=END,'Invalid or duplicated roster identity/date')
        need(re.fullmatch('[A-Z0-9]{2,3}',r['carrier']) and re.fullmatch('[A-Z]{3}',r['origin']),'Invalid group')
        out[k]=(d,label(r['material_60']),r['carrier'],r['origin'])
    need(len(out)>0,'Empty roster')
    return out
def manifest_check(m,roster_path,path):
    need(type(m) is dict and set(m)==set(META) and m['schema']==SCHEMA and m['target']=='material_60',
         'Exact Material60 manifest; DOT and cancellation are distinct')
    need(iso(m['fitThrough']) and iso(m['calibrationThrough']) and m['fitThrough']<=m['calibrationThrough']<START,
         'Fit/calibration overlaps evaluation; saved current V2/V3 weights cannot grade Feb-Mar')
    need(hexsha(m['modelArtifactSha256']) and m['predictionSha256']==sha(path) and m['rosterSha256']==sha(roster_path),
         'Model identity or frozen file commitment mismatch')
    need(type(m['trainingPrevalence']) in (int,float) and math.isfinite(m['trainingPrevalence']) and
         0<m['trainingPrevalence']<1,'Training prevalence only')
    need((m['scope']==SCOPE_STATIC and m['horizonMinutes'] is None) or
         (m['scope']==SCOPE_PROXY and type(m['horizonMinutes']) is int and m['horizonMinutes'] in (120,360,1440)),
         'Static reference must not be relabelled as horizon model')
def predictions(path,manifest,roster_path,rows):
    manifest_check(manifest,roster_path,path)
    result={};seen=set()
    for r in read_csv(path,KEYS):
        k=r['key']
        need(k in rows and k not in seen and r['date']==rows[k][0],'Duplicate, foreign or mismatched flight identity/date')
        seen.add(k)
        if r['p']=='' :continue
        v=float(r['p']);need(math.isfinite(v) and 0<=v<=1,'Invalid probability')
        result[k]=v
    need(seen==set(rows),'Every roster flight must be present; use blank for abstention')
    return result
def compare(roster_path,candidates,horizon=None):
    rows=roster(roster_path)
    need(bool(candidates) and (horizon is None or type(horizon) is int and horizon in (120,360,1440)),'Comparison scope')
    loaded={};manifests={}
    for name,(path,m) in candidates.items():
        need(re.fullmatch('[A-Za-z0-9_-]{1,64}',name) is not None,'Candidate name')
        pred=predictions(path,m,roster_path,rows)
        need(m['scope']==SCOPE_STATIC or m['horizonMinutes']==horizon,'Mismatched dynamic horizon')
        loaded[name]=pred;manifests[name]=m
    need(horizon is None or any(m['scope']==SCOPE_PROXY for m in manifests.values()),'No candidate trained for declared horizon')
    common=set.intersection(*(set(x) for x in loaded.values()))
    known=sorted(k for k in common if rows[k][1] is not None)
    need(len(known)>0,'No common known labels')
    y=[rows[k][1] for k in known]
    o={k:(v[0],{'material_60':v[1]}) for k,v in rows.items()}
    base=next(iter(loaded))
    models={}
    for name,p in loaded.items():
        m=manifests[name];g=grade(y,[p[k] for k in known],True,m['trainingPrevalence'])
        by={}
        for axis,idx in [('carrier',2),('origin',3)]:
            by[axis]={}
            for value in sorted({rows[k][idx] for k in known}):
                ks=[k for k in known if rows[k][idx]==value]
                if len(ks)>=100:
                    by[axis][value]=grade([rows[k][1] for k in ks],[p[k] for k in ks],True,m['trainingPrevalence'])
        models[name]={'scope':m['scope'],'horizonMinutes':m['horizonMinutes'],
            'modelArtifactSha256':m['modelArtifactSha256'],'eligibleScored':len(p),
            'abstentions':len(rows)-len(p),'matchedKnownGrade':g,'subgroupsMin100':by}
    paired={}
    if len(set(rows[k][0] for k in known))>=7 and len(known)>=100 and 0<sum(y)<len(y):
        for name,p in loaded.items():
            if name!=base:
                paired[name]=paired_day_ci(np.array([rows[k][0] for k in known]),np.array(y),
                    np.array([loaded[base][k] for k in known]),np.array([p[k] for k in known]))
    return {'schema':SCHEMA,'target':'material_60','horizonMinutes':horizon,
        'evaluationStart':START,'evaluationEnd':END,'rosterSha256':sha(roster_path),
        'rosterRows':len(rows),'commonScored':len(common),'commonKnown':len(known),
        'knownEvents':sum(v[1]==1 for v in rows.values()),'models':models,'pairedReference':base,
        'pairedBrier':paired,'fullRosterAdvisorCapacity':roster_review_capacity(o,{k:(v,) for k,v in loaded.items()},'material_60'),
        'independentHoldoutEvaluated':False,'sourceReceiptVerified':False,
        'customerReady':False,'promotionAllowed':False,'peerFitDatesSelfDeclared':True}
def export(cohort_dir,bundle_dir,out):
    d,m=cohort(cohort_dir)
    need(m['originalFlightCohortSha256']==EXPECTED_COHORT,'Pinned source cohort mismatch')
    dev=d.loc[d.date.between(START,END)].copy()
    need(len(dev)==51878 and dev.identity.is_unique and dev.material_60.notna().all(),'Pinned development census')
    b=load_bundle(bundle_dir,PIN)
    p=replay(b,dev[list(FIELDS)])['MEAN_SUPPORT']
    cats=b[0]['categories']
    supported=dev[['carrier','origin','dest','route']].apply(lambda col:col.isin(cats[col.name])).all(axis=1).to_numpy()
    # Full archived model replay is an engineering verification. The team
    # interchange additionally respects the offline scorer abstention policy.
    archived=grade(dev.material_60.astype(int).tolist(),p,True,float(d.loc[d.date.str.startswith('2025-'),'material_60'].mean()))
    need(abs(archived['probabilityMetrics']['brier']-.09499275351411009)<=1e-12,'Prior model replay drift')
    out.mkdir(mode=0o700)
    r=out/'roster.csv';pred=out/'static-material60.csv'
    write_csv(r,('key','date','material_60','carrier','origin'),
        ((v.identity,v.date,int(v.material_60),v.carrier,v.origin) for v in dev.itertuples(index=False)))
    write_csv(pred,KEYS,((v.identity,v.date,format(p[i],'.17g') if supported[i] else '') for i,v in enumerate(dev.itertuples(index=False))))
    meta={'schema':SCHEMA,'target':'material_60','horizonMinutes':None,'scope':SCOPE_STATIC,
        'fitThrough':'2025-10-31','calibrationThrough':'2026-01-31','modelArtifactSha256':PIN,
        'predictionSha256':sha(pred),'rosterSha256':sha(r),'trainingPrevalence':float(d.loc[d.date.str.startswith('2025-'),'material_60'].mean())}
    write_json(out/'static-manifest.json',meta)
    report=compare(r,{'static':(pred,meta)})
    report['archivedFullReplayBrier']=archived['probabilityMetrics']['brier']
    report['actualRefits']=0;report['sourceCohortSha256']=EXPECTED_COHORT
    write_json(out/'aggregate-report.json',report)
    print('TEAM_STATIC_BACKTEST_EXPORT',json.dumps({'rows':len(dev),'scored':int(supported.sum()),'abstentions':int((~supported).sum()),
        'archivedFullReplayBrier':report['archivedFullReplayBrier'],'rosterSha256':meta['rosterSha256'],'predictionSha256':meta['predictionSha256']}),flush=True)
def adapt_peer(parquet,roster_path,out):
    # Archived teammate grade output includes carrier, flight (= carrier+flight
    # number), dep_min and p. The original exact number must be retained as text.
    # Do not use actual tail to choose evaluation membership.
    r=roster(roster_path)
    d=pd.read_parquet(parquet,columns=['flight_date','carrier','flight','origin','dest','dep_min','p'])
    matches={};dupes=set();outside=0
    outside_dates = 0
    for row in d.itertuples(index=False):
        ts=pd.Timestamp(row.flight_date)
        need(ts.tzinfo is None and ts==ts.normalize(),'Source service date not a midnight civil date')
        day=ts.strftime('%Y-%m-%d')
        if not START <= day <= END:
            outside += 1
            outside_dates += 1
            continue
        need(isinstance(row.carrier,str) and isinstance(row.flight,str) and row.flight.startswith(row.carrier),
             'Missing carrier-prefixed flight string')
        minute=row.dep_min
        need(isinstance(minute,(int,np.integer)) and not isinstance(minute,bool),'Source integer departure minute')
        k=team_key(day,row.carrier,row.flight[len(row.carrier):],row.origin,row.dest,int(minute))
        if k not in r:outside+=1;continue
        if k in matches or k in dupes:matches.pop(k,None);dupes.add(k);continue
        v=float(row.p);need(math.isfinite(v) and 0<=v<=1,'Bad peer probability')
        matches[k]=v
    write_csv(out,KEYS,((k,v[0],format(matches[k],'.17g') if k in matches else '') for k,v in r.items()))
    return {'rosterRows':len(r),'matched':len(matches),'duplicateKeysQuarantined':len(dupes),'outsideRosterRows':outside,'outsideComparisonDateRows':outside_dates,'predictionSha256':sha(out),'rosterSha256':sha(roster_path)}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='cmd',required=True)
    a=s.add_parser('export');a.add_argument('cohort',type=Path);a.add_argument('bundle',type=Path);a.add_argument('out',type=Path)
    a=s.add_parser('adapt-peer');a.add_argument('parquet',type=Path);a.add_argument('roster',type=Path);a.add_argument('out',type=Path)
    a=s.add_parser('compare');a.add_argument('roster',type=Path);a.add_argument('--candidate',nargs=3,action='append',required=True);a.add_argument('--horizon',type=int);a.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    if a.cmd=='export':export(a.cohort,a.bundle,a.out)
    elif a.cmd=='adapt-peer':print(json.dumps(adapt_peer(a.parquet,a.roster,a.out),indent=2))
    else:
        c={}
        for n,fp,mp in a.candidate:
            need(n not in c,'Duplicate candidate name');c[n]=(Path(fp),json.loads(Path(mp).read_text()))
        write_json(a.out,compare(a.roster,c,a.horizon))
