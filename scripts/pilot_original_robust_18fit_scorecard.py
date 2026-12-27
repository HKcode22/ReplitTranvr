#!/usr/bin/env python3
"""Verify completed original six-hub 18-fit source report and publish a readable,
non-promotional retrospective fallback-vs-missingness-robust model comparison.
This program is source-report-only: no packages, no BTS download, no model fitting."""
from __future__ import annotations
import argparse,hashlib,json,math
from pathlib import Path

SCENARIOS={'FULL':'JOINT','FAA':'METAR','METAR':'FAA','BOTH':'STATIC'}
HEADS=('cancellation','material_60')
HORIZONS=('360','120')
FEATURES={'STATIC':9,'FAA':21,'METAR':27,'JOINT':39}
SCHEMA='travnr-pilot-source-robust-vs-fallback-evidence-v1'

def need(ok,why):
    if not ok:
        raise ValueError('PILOT_18FIT_SCORECARD_REFUSED: '+why)

def numeric(x,why):
    need(isinstance(x,(float,int)) and not isinstance(x,bool) and math.isfinite(x),why)
    return float(x)

def check_metric(x,why):
    need(isinstance(x,dict),why)
    b=numeric(x.get('brier'),why+' Brier')
    auc=numeric(x.get('rocAuc'),why+' AUC')
    need(0<=b<=1 and 0<=auc<=1,why+' invalid bound')
    return b,auc

def audit(r,*,source_run_id=50976047103,source_report_sha256=None):
    need(source_run_id==50976047103,'original immutable actual source workflow ID')
    need(r.get('schema')=='travnr-pilot-original-six-hub-joint-faa-metar-v2','original report schema')
    need(r.get('modelFitCount')==18 and r.get('status')=='ARCHIVED_ORIGINAL_SOURCES_ONLY_NOT_LIVE',
         'original research fit count/status')
    for k in ('customerReady','customerModelReleased','originalSourceReceiverReceiptVerified',
              'independentNewFutureHoldoutEvaluated','actualAirlineScheduleVersionAvailableAtRealCutoffVerified',
              'originalSourceFlightRowsOrModelWeightsUploaded'):
        need(r.get(k) is False,'non-release truth '+k)
    sha=r.get('sourceOriginalFlightCohortSha256')
    need(isinstance(sha,str) and len(sha)==64 and all(c in '0123456789abcdef' for c in sha),
         'exact cohort SHA')
    originals=r.get('originalIem60StationMonthSha256')
    need(isinstance(originals,list) and len(originals)==60 and all(isinstance(s,str) and
      len(s)==64 and all(c in '0123456789abcdef' for c in s) for s in originals),
      '60 original weather SHA strings')
    need(set(r.get('modelComparisons',{}))==set(HEADS),'two genuine binary target families')
    need(r.get('historicalProxyHorizonMinutes')==[360,120],
         'only original historical T6/T2')
    roleCounts=r.get('sourceRoleCounts',{})
    need(isinstance(roleCounts,dict) and set(roleCounts)=={'train','calibration','comparison'}
         and sum(roleCounts.values())==r.get('actualSixHubFlightRows'),'original source role population')
    rows=[];seenCpuStatic=set();seconds=0.;outageCounts={}
    for head in HEADS:
        need(set(r['modelComparisons'][head])==set(HORIZONS),'both source horizons '+head)
        for horizon in HORIZONS:
            group=r['modelComparisons'][head][horizon]
            known=group.get('knownRows',{})
            need(set(known)=={'train','calibration','comparison'} and
                 all(isinstance(n,int) and n>100 for n in known.values()),
                 'per-target known outcome denominators '+head)
            variants=group.get('variants',{})
            need(set(variants)==set(FEATURES),'four already trained baselines')
            for name,n_features in FEATURES.items():
                item=variants[name]
                need(item.get('inputFeatures')==n_features and item.get('customerReady') is False,
                     'original model family features/release '+name)
                check_metric(item.get('calibrated'),name+' '+head)
                elapsed=numeric(item.get('actualCpuFitSeconds'),name+' fitSeconds')
                need(elapsed>0,'model was actually fit')
                if name!='STATIC' or head not in seenCpuStatic:
                    seconds+=elapsed
                if name=='STATIC':seenCpuStatic.add(head)
            robust=group.get('availabilityRobustJoint',{})
            need(robust.get('candidate')=='AVAILABILITY_ROBUST_JOINT_RESEARCH_ONLY' and
                 robust.get('inputFeatures')==39 and robust.get('customerReady') is False and
                 robust.get('actualSourceReceiptsQualified') is False and
                 robust.get('scenarioCalibrationsFittedOnlyOnHistoricalCalibration') is True,
                 'unqualified research candidate, NOT customer inference')
            mix=robust.get('fixedOutageMix')
            need(mix==dict(FULL=.4,FAA=.2,METAR=.2,BOTH=.2),
                 'outage training mix must be fixed before comparison')
            outage=robust.get('trainingSourceOutageCounts',{})
            need(set(outage)==set(SCENARIOS) and all(isinstance(n,int) and n>0 for n in outage.values())
                 and sum(outage.values())==known['train'],'no outcome-selected source outage cohort')
            outageCounts[head+' T-'+str(int(horizon)//60)]=outage
            elapsed=numeric(robust.get('actualCpuFitSeconds'),'robust actual fitSeconds')
            need(elapsed>0,'robust candidate actually fit')
            seconds+=elapsed
            missingCells=group.get('sourceNullCells',{})
            need(set(missingCells)=={'FAA','METAR'},'authentic original null count families')
            for sourceFamily,columns in [('FAA',12),('METAR',18)]:
                cells=missingCells[sourceFamily]
                need(set(cells)==set(known),'all source training/calibration/comparison roles')
                for role,n in known.items():
                    need(isinstance(cells[role],int) and 0<=cells[role]<=n*columns,
                         'original missing numeric source cell count '+sourceFamily+'/'+role)
            scenarios=robust.get('scenarios',{})
            need(set(scenarios)==set(SCENARIOS),'four source availability scenarios')
            for scenario,fallback in SCENARIOS.items():
                entry=scenarios[scenario]
                need(entry.get('fallbackVariant')==fallback and
                     entry.get('calibrationRows')==known['calibration'] and
                     entry.get('comparisonRows')==known['comparison'],
                     'same target, denominator and calibrator for '+scenario)
                need(entry.get('independentlyFittedFallback')==variants[fallback]['calibrated'],
                     'independently fitted fallback must be actual original')
                rb,ra=check_metric(entry.get('calibrated'),'robust '+scenario)
                fb,fa=check_metric(entry.get('independentlyFittedFallback'),'fallback '+scenario)
                pair=entry.get('pairedRobustMinusFallbackBrier',{})
                need(pair.get('status')=='PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE'
                     and pair.get('notProspective') is True and pair.get('noPromotion') is True,
                     'paired date block research must not be promoted')
                blocks=pair.get('dateBlocks')
                need(isinstance(blocks,int) and blocks>=60,'enough comparison date blocks')
                point=numeric(pair.get('catboostMinusNodeBrierPoint'),'paired Brier point')
                low,high=pair.get('interval95',[])
                low=numeric(low,'paired CI low');high=numeric(high,'paired CI high')
                need(low<=high and abs(point-(rb-fb))<1e-9,
                     'paired point must match exact source model Brier')
                budget=entry.get('advisorDailyCapacities',{})
                need(budget.get('status')=='RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY'
                     and budget.get('same_population') is True and
                     isinstance(budget.get('days'),int) and budget['days']>=60,
                     'historical reviewer budget scope/independent days')
                rates=budget.get('rates',{})
                need(set(rates)=={'0.05','0.1','0.2'},
                     'compare genuine 5/10/20 percent daily reviewer budgets')
                for rate,c in rates.items():
                    reviews=c.get('reviews')
                    need(c.get('eligible_rows')==known['comparison'] and
                         c.get('material_outcomes')==group['events']['comparison'] and
                         isinstance(reviews,int) and 0<=reviews<=known['comparison'],
                         'same actual reviewer population, outcomes and total slots')
                    rankers=c.get('rankers',{})
                    need(set(rankers)=={'DROPOUT_ROBUST','FITTED_FALLBACK'},
                         'compare the only same-population source rankers')
                    for ranker,s in rankers.items():
                        hits=s.get('captured')
                        need(isinstance(hits,int) and 0<=hits<=min(reviews,c['material_outcomes'])
                             and s.get('false_reviews')==reviews-hits and
                             s.get('missed')==c['material_outcomes']-hits,
                             'true/false advisor review accounting '+ranker)
                        precision=s.get('precision')
                        recall=s.get('recall')
                        need((precision is None and reviews==0 or
                              reviews>0 and isinstance(precision,(float,int)) and
                              abs(precision-hits/reviews)<1e-10),
                             'real review precision denominator')
                        need((recall is None and c['material_outcomes']==0 or
                              c['material_outcomes']>0 and isinstance(recall,(float,int)) and
                              abs(recall-hits/c['material_outcomes'])<1e-10),
                             'real event recall denominator')
                cap=rates['0.1']
                advisor10=dict(reviewerSlots=cap['reviews'],
                    observedEvents=cap['material_outcomes'],
                    robustCaptured=cap['rankers']['DROPOUT_ROBUST']['captured'],
                    fallbackCaptured=cap['rankers']['FITTED_FALLBACK']['captured'],
                    robustFalseReviews=cap['rankers']['DROPOUT_ROBUST']['false_reviews'],
                    fallbackFalseReviews=cap['rankers']['FITTED_FALLBACK']['false_reviews'],
                    differenceEventsCaptured=(cap['rankers']['DROPOUT_ROBUST']['captured']-
                                              cap['rankers']['FITTED_FALLBACK']['captured']),
                    genuineRealCustomerReviewMeasured=False)
                rows.append(dict(target=head,horizonHours=int(horizon)//60,
                   scenario=scenario,fallback=fallback,comparisonFlights=known['comparison'],
                   sourceOriginalNumericCellMissingFraction={
                    family:missingCells[family]['comparison']/(known['comparison']*columns)
                    for family,columns in [('FAA',12),('METAR',18)]},
                   advisorReview10pct=advisor10,
                   robustBrier=rb,fallbackBrier=fb,deltaBrier=point,
                   robustAuc=ra,fallbackAuc=fa,deltaAuc=ra-fa,
                   pairedDateBlocks=blocks,paired95=[low,high],
                   retrospectiveDirectionalLabel=(
                    'ROBUST_LOWER_BRIER' if high<0 else
                    'FALLBACK_LOWER_BRIER' if low>0 else
                    'INCONCLUSIVE_PAIRED_INTERVAL')))
    need(len(rows)==16 and len(seenCpuStatic)==2,'full 18-fit source science accounting')
    return dict(schema=SCHEMA,sourceRunId=source_run_id,sourceReportSha256=source_report_sha256,
       sourceOriginalFlightCohortSha256=sha,originalWeatherStationMonths=60,
       originalSixHubFlightRows=r['actualSixHubFlightRows'],sourceRoleCounts=roleCounts,
       originalModelFits=18,measuredSumIndividualFitSeconds=round(seconds,4),
       researchScenarios=rows,trainingOutageByHeadHorizon=outageCounts,
       brierRobustLower=sum(x['deltaBrier']<0 for x in rows),
       brierFallbackLower=sum(x['deltaBrier']>0 for x in rows),
       pairedRobustLower=sum(x['retrospectiveDirectionalLabel']=='ROBUST_LOWER_BRIER' for x in rows),
       pairedFallbackLower=sum(x['retrospectiveDirectionalLabel']=='FALLBACK_LOWER_BRIER' for x in rows),
       result='RETROSPECTIVE_COMPARISON_ONLY_NO_MODEL_ROUTING_OR_RELEASE',
       sourceReceiverVerified=False,newIndependentFutureHoldoutEvaluated=False,
       customerReady=False)

def render(r):
    need(r.get('schema')==SCHEMA,'scorecard schema')
    lines=['# Real original 18-fit FAA + IEM source fallback versus missingness-aware CatBoost',
       '',
       '**Research-only.** Exact original [GitHub Actions #50976047103](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976047103) successfully fitted 18 real CatBoost models, including four added 39-feature source-dropout candidates. All outcomes were historical six-hub US BTS, without independently proven original receiver timestamp or protected future holdout. These are not customer-readiness tests.',
       '',
       '**Original report SHA256:** \`'+str(r['sourceReportSha256'])+'\`  ',
       '**Original six-hub flight cohort SHA256:** \`'+r['sourceOriginalFlightCohortSha256']+'\`  ',
       '**18 separately measured fit wall times sum:** '+format(r['measuredSumIndividualFitSeconds'],'.2f')+
       ' seconds; this excludes source download, preprocessing, API access and CI overhead.',
       '',
       'A negative **robust − fallback Brier** means the new dropout-trained model did better (lower error); a positive difference favors the independently trained source-appropriate fallback. The paired 95% intervals resample historical flight service dates; their uncertainty is descriptive, and Apr–Jun 2026 was already exposed.',
       '',
       '| Target | Horizon | Source missing | Robust Brier | Fallback Brier | Difference | Robust AUC | Fallback AUC | Paired interval |',
       '|---|---|---|---:|---:|---:|---:|---:|---|']
    for x in r['researchScenarios']:
        ci=x['paired95']
        lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+
         ' | '+x['scenario']+' (→ '+x['fallback']+') | '+
         format(x['robustBrier'],'.6f')+' | '+format(x['fallbackBrier'],'.6f')+' | '+
         format(x['deltaBrier'],'+.6f')+' | '+
         format(x['robustAuc'],'.5f')+' | '+format(x['fallbackAuc'],'.5f')+
         ' | ['+format(ci[0],'+.6f')+', '+format(ci[1],'+.6f')+'] |')
    lines+=['',
       '## Same-flights advisor 10% daily review burden (historical, not real advisors)',
       '',
       'Each scenario is separately scored on exactly the same known labeled historical flights. Review slots are floor(10% of each day). Captured means observed positive target outcome in those slots, not a saved rebooking or verified waiver.',
       '',
       '| Target | Horizon | Source missing | Review slots | Positive events in cohort | Robust captured | Fallback captured | Δ captured | Robust false reviews | Fallback false reviews | FAA null % | METAR null % |',
       '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
    for x in r['researchScenarios']:
        c=x['advisorReview10pct']; missing=x['sourceOriginalNumericCellMissingFraction']
        lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+' | '+
          x['scenario']+' | '+str(c['reviewerSlots'])+' | '+str(c['observedEvents'])+
          ' | '+str(c['robustCaptured'])+' | '+str(c['fallbackCaptured'])+
          ' | '+str(c['differenceEventsCaptured'])+' | '+
          str(c['robustFalseReviews'])+' | '+str(c['fallbackFalseReviews'])+
          ' | '+format(missing['FAA']*100,'.1f')+'% | '+format(missing['METAR']*100,'.1f')+'% |')
    lines+=['',
       '**Retrospective Brier direction:** robust lower in '+str(r['brierRobustLower'])+
       '/16 matched cases, separately fitted fallback lower in '+str(r['brierFallbackLower'])+
       '/16. Paired interval excluding zero: robust '+str(r['pairedRobustLower'])+
       ', fallback '+str(r['pairedFallbackLower'])+'. These are not independent prospective wins.',
       '',
       '## Recommendation for next research (not model promotion)',
       '',
       'Retain all independently fitted source-specific baselines and the dropout-trained candidate as **parallel research alternatives**. There is no universal winner: the robust model loses the complete-source cancellation T−2 comparison to the JOINT model, while it improves some two-source-outage material-delay Brier comparisons. Selecting a customer router based on Apr–Jun exposed results would leak test-set information into deployment choice.',
       '',
       'To qualify a later source-availability router, predeclare a rule from training/calibration data, secure genuine original issued/observed/durable source clocks, and compare on a separate genuinely unexposed chronological population with denominator, coverage, Brier, AUC, reviewer burden and paired day uncertainty. No downstream live v2/v3 model replacement is authorized.',
       '',
       '## Scope and preservation',
       '',
       '- Original feature groups: STATIC 9, FAA 12, IEM METAR 18, JOINT 39. The other fitted models remain preserved and measured on identical flights.',
       '- Four dropout roles: FULL 40%, FAA missing 20%, METAR missing 20%, BOTH missing 20% of **training rows only**; proportions are experimental, not measured provider outages.',
       '- Four target/horizon combinations (cancellation/material60, T−2/T−6), each evaluated under four source availability scenarios; actual 18-fit count includes only two static fits rather than counting static twice.',
       '- All originally protected future outcomes remain sealed; no retrospective correctness claim becomes live prediction acceptance. No customer, account, paid provider or UV022 side effects.',
       '']
    return '\n'.join(lines)

def main():
    a=argparse.ArgumentParser()
    a.add_argument('report',type=Path);a.add_argument('--output',type=Path,required=True)
    z=a.parse_args()
    src=z.report.read_bytes()
    obj=json.loads(src)
    summary=audit(obj,source_report_sha256=hashlib.sha256(src).hexdigest())
    need(not z.output.exists(),'refuse overwrite any existing exact-source scorecard')
    z.output.mkdir(parents=True)
    (z.output/'audit.json').write_text(json.dumps(summary,indent=2,sort_keys=True)+'\n')
    (z.output/'audit.md').write_text(render(summary))
    print(json.dumps({k:summary[k] for k in ('result','originalModelFits','brierRobustLower',
      'brierFallbackLower','pairedRobustLower','pairedFallbackLower',
      'measuredSumIndividualFitSeconds')},sort_keys=True))
if __name__=='__main__':
    main()
