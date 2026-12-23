#!/usr/bin/env python3
"""BTS Q1 vs Q2 prevalence and fixed-bin calibration; already-exposed development only."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from audit_pilot_lagged_history_aggregate import audit,BASE,CHALLENGE

SOURCE_SHA='32237381cf1885644b1bbdac7ed0517737ec76b0'
REPORT_SHA='8ece801063575f3e0d9ae0a76d6f66997c128a8fb94aebdc6185f027cf209a53'

def need(x,why):
    if not x:raise ValueError('PILOT_ORIGINAL_BTS_CALIBRATION_REFUSED: '+why)

def bins(m):
    a=m.get('reliabilityBins')
    n=m.get('rows');y=m.get('positives')
    need(type(n) is int and n>0 and type(y) is int and
         0<=y<=n and isinstance(a,list) and 1<=len(a)<=10,
         'Original known-label denominator/bins')
    seen=set();nr=ny=hi=hy=0;ece=0.
    for item in a:
        i=item.get('bin');k=item.get('rows')
        p=item.get('predicted');q=item.get('observed')
        need(type(i) is int and 0<=i<=9 and i not in seen and
             type(k) is int and k>0 and type(p) in (int,float) and
             type(q) in (int,float) and math.isfinite(p) and
             math.isfinite(q) and 0<=q<=1 and i/10-1e-12<=p<=min(1,(i+1)/10)+1e-12,
             'Invalid, duplicate or out-of-bucket reliability row')
        seen.add(i)
        events=round(k*q)
        need(0<=events<=k and abs(events-k*q)<1e-7,
             'Bin positive fraction must represent original integer events')
        nr+=k;ny+=events;ece+=k*abs(p-q)
        if i>=1:hi+=k;hy+=events
    need(nr==n and ny==y and
         type(m.get('ece')) in (float,int) and
         math.isclose(ece/n,m['ece'],abs_tol=1e-9,rel_tol=0),
         'Total original source rows, positive events or ECE drift')
    return {'knownRows':n,'knownEvents':y,'highProbabilityRows':hi,
            'highProbabilityEvents':hy,'highProbabilityShare':hi/n,
            'highProbabilityEventShare':hy/y if y else None}

def card(report):
    check=audit(report,SOURCE_SHA)
    need(check['fitCount']==4 and check['customerReady'] is False,
         'Four independently source-audited actual LightGBMs')
    result={}
    for head,x in report['heads'].items():
        result[head]={}
        for v in (BASE,CHALLENGE):
            m=x['models'][v]
            qc=m['q1CalibrationRaw'];raw=m['q2Raw'];cal=m['q2InterceptCalibrated']
            q={k:bins(m[k]) for k in ['q1CalibrationRaw','q2Raw','q2InterceptCalibrated']}
            logit=m['calibrationInterceptFitOnQ1Only']
            need(type(logit) in (float,int) and math.isfinite(logit),'Q1-only intercept')
            result[head][v]={
                'features':m['featureCount'],
                'q1EventRate':qc['prevalence'],'q2EventRate':raw['prevalence'],
                'q1ToQ2RateRatio':qc['prevalence']/raw['prevalence'],
                'q1Intercept':logit,
                'rawQ2Brier':raw['brier'],'interceptQ2Brier':cal['brier'],
                'interceptMinusRawQ2Brier':cal['brier']-raw['brier'],
                'rawQ2ECE':raw['ece'],'interceptQ2ECE':cal['ece'],
                'interceptMinusRawQ2ECE':cal['ece']-raw['ece'],
                'rawQ2BinEvidence':q['q2Raw'],
                'interceptQ2BinEvidence':q['q2InterceptCalibrated'],
            }
    return {'schema':'travnr-genuine-bts-q1-q2-reliability-descriptive-v1',
            'status':'EXPOSED_HISTORICAL_DEVELOPMENT_ONLY_DO_NOT_TUNE',
            'originalSourceSha':SOURCE_SHA,'originalReportSha256':REPORT_SHA,
            'fullyAuditedFourSourceModels':True,
            'independentFutureTest':False,'q2LabelsUsedForFitOrSelection':False,
            'sourceIssuedAndReceivedAtCutoffProven':False,
            'customerReady':False,'modelPromotion':False,'heads':result}

def markdown(r):
    lines=['# Actual original BTS Q1 versus Q2 prevalence/calibration',
           '',
           '**Descriptive research on already-exposed Q2; no customer promotion.**',
           'These different seasonal cohorts can have many confounding differences.',
           '',
           '| Target | Features | Q1 event rate | Q2 event rate | Q1/Q2 ratio | Q2 raw Brier | Q2 Q1-intercept Brier | Q2 raw ECE | Q2 Q1-intercept ECE |',
           '|---|---:|---:|---:|---:|---:|---:|---:|---:|']
    for h,v in r['heads'].items():
        for data in v.values():
            lines.append(f"| {h} | {data['features']} | "
              f"{data['q1EventRate']*100:.3f}% | {data['q2EventRate']*100:.3f}% | "
              f"{data['q1ToQ2RateRatio']:.2f}x | "
              f"{data['rawQ2Brier']:.8f} | {data['interceptQ2Brier']:.8f} | "
              f"{data['rawQ2ECE']:.6f} | {data['interceptQ2ECE']:.6f} |")
    lines.extend(['','## Original raw predictions at or above a 10% probability',
                  '',
                  'Probability >=10% is NOT the top 10% daily advisor review budget.',
                  '| Target | Features | Original Q2 rows >=10% probability | Original Q2 events in those rows |',
                  '|---|---:|---:|---:|'])
    for h,v in r['heads'].items():
        for data in v.values():
            b=data['rawQ2BinEvidence']
            lines.append(f"| {h} | {data['features']} | {b['highProbabilityRows']:,} | "
                         f"{b['highProbabilityEvents']:,} |")
    lines.extend(['','Q1-positive intercepts increased probabilities on Q2,',
     'a lower-prevalence cohort, and both original raw 23-feature baselines',
     'had lower Q2 Brier and ECE than the Q1-only intercept-adjusted version.',
     'This is consistent with seasonal calibration regime mismatch but is',
     'not a proven cause or a license to retune on exposed Q2 labels.',
     'Source rights, actual before-cutoff data and independent prospective labels',
     'are still missing. customerReady=false.',''])
    return '\n'.join(lines)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('report',type=Path);p.add_argument('outdir',type=Path)
    a=p.parse_args()
    need(not a.outdir.exists(),'Only a new privacy-safe output directory')
    blob=a.report.read_bytes()
    need(hashlib.sha256(blob).hexdigest()==REPORT_SHA,
         'Immutable actual original report digest')
    result=card(json.loads(blob));a.outdir.mkdir()
    (a.outdir/'reliability.json').write_text(
        json.dumps(result,indent=2,sort_keys=True,allow_nan=False)+'\n')
    (a.outdir/'reliability.md').write_text(markdown(result))
    print('PILOT_GENUINE_BTS_Q1_Q2_CALIBRATION_BINS_RECONCILED_NO_TUNING',
          json.dumps({h:{k:v['q1ToQ2RateRatio'] for k,v in x.items()}
                      for h,x in result['heads'].items()},sort_keys=True))
if __name__=='__main__':main()
