#!/usr/bin/env node
// Deterministic offline audit of the exact archived teammate comparison.
// This verifies arithmetic/evaluation shape, NOT raw-data hashes, replay,
// source receipt validity, claim of untouched project-wide holdout or licensing.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const MONTHS=['apr','jun'],HOURS=[2,6,24],VIEWS=['all','no_blank_tail'];
const between=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;
function require(ok,why){if(!ok)throw Error('PILOT_COMBINED_V2_AUDIT_REFUSED: '+why);}
export function auditCombinedV2HistoricalGrade(grade,manifest){
 require(grade&&typeof grade==='object'&&!Array.isArray(grade),'Grade object');
 require(manifest?.version==='travnr-combined-v2'&&Array.isArray(manifest.horizons),
   'Unapproved model manifest');
 require(manifest.label?.dot==='arrived 15+ min late, cancelled or diverted'&&
   manifest.label.cancel==='cancelled'&&
   manifest.label.material==='cancelled or departed 60+ min late',
   'Expected distinguishable outcome definitions');
 require(manifest.horizons.map(h=>h.hours).join(',')==='2,6,24','No independent 90-minute model');
 require(manifest.horizons.every(h=>
   ['dot','cancel','material'].every(k=>Array.isArray(h.heads?.[k])&&h.heads[k].length>0)),
   'Expected three separate trained heads per horizon');
 const expected=MONTHS.flatMap(m=>HOURS.flatMap(h=>VIEWS.map(v=>m+'_'+h+'h_'+v)));
 require(Object.keys(grade).length===expected.length&&
   expected.every(k=>Object.hasOwn(grade,k)), 'Every month/horizon/all- vs subset score required');
 const out=[];
 for(const month of MONTHS)for(const hours of HOURS){
   const all=grade[month+'_'+hours+'h_all'];
   const sub=grade[month+'_'+hours+'h_no_blank_tail'];
   require(sub.flights<=all.flights&&sub.flights>0,
     'All and no-blank-tail populations disagree');
   for(const view of VIEWS){
     const row=grade[month+'_'+hours+'h_'+view],a=row.v1,b=row.v2;
     require(a&&b&&Number.isSafeInteger(row.flights)&&row.flights>0&&
       a.n===row.flights&&b.n===row.flights,
       'Same observed population denominator required');
     for(const x of [a,b]){
       require(['top10_precision','top10_recall','auc','avg_precision',
         'brier','brier_skill','rate','ece'].every(k=>
           between(x[k],k==='brier_skill'?-1:0,1)),
         'Invalid exact-row score values');
     }
     const ci=row.diff_v2_minus_v1_top10_ci95;
     require(Array.isArray(ci)&&ci.length===2&&
       between(ci[0],-1,1)&&between(ci[1],-1,1)&&ci[0]<=ci[1]&&
       Math.abs(a.rate-b.rate)<1e-12,'Invalid paired interval/prevalence');
     const diff=b.top10_precision-a.top10_precision;
     require(diff>=ci[0]-0.025&&diff<=ci[1]+0.025,
       'Claimed paired daily uncertainty cannot bound comparison');
     out.push({month,hours,subset:view,flights:row.flights,
       observedDotPrevalence:a.rate,v1TopTen:a.top10_precision,
       v2TopTen:b.top10_precision,differencePercentagePoints:100*diff,
       pairedDay95CIChangePercentagePoints:ci.map(x=>100*x),
       v1Auc:a.auc,v2Auc:b.auc,v1Brier:a.brier,v2Brier:b.brier,
       excludesBlankFinalBtsTail:view==='no_blank_tail'});
   }
 }
 return {schema:'travnr-pilot-collaborative-research-evidence-audit-v1',
   status:'HISTORICAL_DOT_ONLY_COMPARISON_AUDITED_NOT_CUSTOMER_RELEASE',
   observedMetrics:out,months:MONTHS,
   comparisonHead:'ARRIVAL_15_OR_CANCEL_OR_DIVERT',
   ungradedHeads:['cancellation','departure_material_60'],
   notComparableToPrimaryDepartureMaterialTarget:true,
   globalUntouchedHoldoutNotEstablished:true,
   priorDevelopmentReuseOfAprilJuneDisclosed:true,
   blankBtsFinalTailOutcomeSelectionRisk:true,
   retrospectivelyReportedAircraftTailAssignmentNotProofOfPreCutoffAvailability:true,
   asOfSourceReceiptAuthenticityNotEstablished:true,
   protectedIndependentFutureMonthNotScoredHere:true,
   includesGenuineTMinus90Model:false,
   compare24hV1SingleComponentNotFullShippedEnsemble:true,
   originalGradeReplayedFromSources:false,codeOnlyParityTestsNotScientificProof:true,
   customerReady:false,productionAlertAuthorized:false,modelPromotionAllowed:false};
}
export function auditCurrentRepository(){
 const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 const manifest=JSON.parse(readFileSync(resolve(root,'models/combined/v2/manifest.json'),'utf8'));
 const grade=JSON.parse(readFileSync(resolve(root,
   'research/model-showdown/round2/results/sealed-apr-jun-2026/grade.json'),'utf8'));
 return auditCombinedV2HistoricalGrade(grade,manifest);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(auditCurrentRepository(),null,2));
