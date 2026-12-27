// Read-only experiment evidence report. No provider calls, writes or live
// qualification. Capture bytes once and verify exactly the rows being graded.
import {memoryStore,readJson} from './store.mjs';
import {verifyChain,LIVE_UNKNOWN_INPUT_DEFAULTS} from './scoring.mjs';
import {recoverGradeReceipts} from './grade-receipt-recovery.mjs';
import {gradeRows,admitGradeRows,conflictingFrozenHashes,frozenOutcomeCoverage,modelArtifactIdentity} from './grading.mjs';
import {frozenReviewCapacity} from './frozen-review-capacity.mjs';
import {calibrationReport} from './experiment-report.mjs';
import {levelOf} from './alerts.mjs';
const sha=/^[a-f0-9]{64}$/;
const H=[24,6,2],HEADS=['dot','cancel','material'];
const fail=m=>{throw Error('PILOT_EXPERIMENT_EVIDENCE_REFUSED: '+m);};
const parse=raw=>raw===null?null:JSON.parse(raw);
function rows(raw){
 if(typeof raw!=='string')fail('missing listed evidence file');
 return raw.split('\n').filter(x=>x.trim()).map(x=>JSON.parse(x));
}
// Coverage on actual frozen model inputs, not raw provider data. Counts are
// raw frozen receipts, not independent flights. A finite value is never
// evidence of a contemporaneous assignment, verified source or accuracy.
const inboundNumeric=['z_in_turn','z_in_left','z_in_depdelay','z_in_overdue','z_in_late_vs_turn'];
const predecessorOrigin=['z_in_o_gs','z_in_o_gdp','z_in_o_dly','z_in_o_dly_avg','z_in_o_prog24','z_in_o_plan','z_in_o_spc','z_in_o_nws_svr','z_in_o_nws_winter','z_in_o_nws_trop'];
const planFields=['z_o_plan','z_d_plan','z_in_o_plan'];
export function frozenShadowInputCoverage(frozen){
 const byHorizon={};
 for(const horizon of H){
  const rows=frozen.filter(s=>s.horizon===horizon);
  const counts=keys=>Object.fromEntries(keys.map(k=>{
   const numeric=rows.filter(s=>Number.isFinite(s.input?.extra?.[k])).length;
   return [k,{finiteNumericRecords:numeric,unknownOrNonNumericRecords:rows.length-numeric,
     finiteShare:rows.length?numeric/rows.length:null}];
  }));
  const coverageByHead={};
  for(const head of HEADS){
   const cards=rows.map(s=>s.coverageByHead?.[head]).filter(c=>Number.isSafeInteger(c?.known)&&Number.isSafeInteger(c?.total)&&
     c.total>0&&c.known>=0&&c.known<=c.total&&Number.isSafeInteger(c.explicitInputKnown)&&c.explicitInputKnown>=0&&c.explicitInputKnown<=c.known);
   const total=cards.reduce((n,c)=>n+c.total,0),known=cards.reduce((n,c)=>n+c.known,0),explicit=cards.reduce((n,c)=>n+c.explicitInputKnown,0);
   coverageByHead[head]={validCoverageRecords:cards.length,missingOrInvalidCoverageRecords:rows.length-cards.length,
    numericFeatureCells:known,explicitInputFeatureCells:explicit,totalFeatureCells:total,
    numericFeatureShare:total?known/total:null,explicitInputFeatureShare:total?explicit/total:null};
  }
  byHorizon[horizon]={frozenRecords:rows.length,distinctFlightKeyCount:new Set(rows.map(s=>s.flightKey)).size,
   advisorUnscoredRecords:rows.filter(s=>levelOf(s.score)==='unscored').length,
   v3InboundFieldsUsedByModel:horizon!==24,
   numericalInbound:horizon===24?null:counts(inboundNumeric),
   predecessorOrigin:horizon===24?null:counts(predecessorOrigin),
   rowsWithFiniteAnyNumericalInbound:horizon===24?null:rows.filter(s=>inboundNumeric.some(k=>Number.isFinite(s.input?.extra?.[k]))).length,
   planFields:counts(planFields),finitePlanValueRecords:rows.filter(s=>planFields.some(k=>Number.isFinite(s.input?.extra?.[k]))).length,
   allHeadCoverage:coverageByHead};
 }
 return {denominator:'RAW_FROZEN_RECORDS_NOT_ALL_ENROLLED_FLIGHTS',byHorizon,
  sourceReceiptQualificationEstablished:false,customerReady:false};
}

// The same model weights may be used with different input policies. An
// untagged historical row cannot prove when a runtime update was deployed.
const MEDIAN_POLICY='parity-row-median-v1';
const STRICT_POLICY='strict-all-inputs-v1';
const validP=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
function inputPolicy(row){
 // Dec 27: strict-all-inputs-v1 rows are frozen only with every model input present.
 if(row.unknownInputPolicy===STRICT_POLICY)return Array.isArray(row.sourceGaps)&&row.sourceGaps.length===0&&
   row.defaultedInputs===undefined&&row.scoreWithoutDefaults===undefined?STRICT_POLICY:'UNKNOWN_OR_INVALID';
 if(row.unknownInputPolicy===undefined&&row.defaultedInputs===undefined&&row.scoreWithoutDefaults===undefined)return 'LEGACY_UNTAGGED';
 if(row.unknownInputPolicy!==MEDIAN_POLICY||!Array.isArray(row.defaultedInputs)||
    new Set(row.defaultedInputs).size!==row.defaultedInputs.length||
    row.defaultedInputs.some(k=>typeof k!=='string'||!Object.hasOwn(LIVE_UNKNOWN_INPUT_DEFAULTS,k)||
       row.input?.extra?.[k]!==LIVE_UNKNOWN_INPUT_DEFAULTS[k])||
    !HEADS.every(k=>validP(row.scoreWithoutDefaults?.[k])))return 'UNKNOWN_OR_INVALID';
 if(!row.defaultedInputs.length&&!HEADS.every(k=>row.score?.[k]===row.scoreWithoutDefaults[k]))return 'UNKNOWN_OR_INVALID';
 return MEDIAN_POLICY;
}
export function frozenInputPolicyComparison(frozen,grades,statuses){
 const groups=new Map();
 for(const row of frozen){
  const policy=inputPolicy(row);
  const key=JSON.stringify([row.modelVersion??null,modelArtifactIdentity(row),policy]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
 }
 const dedup=admitGradeRows(grades).admitted;
 const byHash=new Map(dedup.map(g=>[g.hash,g]));
 const partitions=[...groups].map(([key,rs])=>{
  const [modelVersion,artifactSetSha256,policy]=JSON.parse(key),hs=new Set(rs.map(r=>r.hash));
  const gs=dedup.filter(g=>hs.has(g.hash));
  const byHorizon={};
  for(const h of H){
   const rows=rs.filter(r=>r.horizon===h);
   const metrics={},affectedMetrics={},probabilityShift={};
   for(const head of HEADS){
    const paired=subset=>{
     let n=0,positive=0,filledLoss=0,rawLoss=0,filledMean=0,rawMean=0;
     for(const row of subset){
      const g=byHash.get(row.hash),y=g?.outcome?.[head],a=row.score?.[head],b=row.scoreWithoutDefaults?.[head];
      if(policy!==MEDIAN_POLICY||row.score?.abstain||!(y===0||y===1)||!validP(a)||!validP(b))continue;
      n++;positive+=y;filledLoss+=(a-y)**2;rawLoss+=(b-y)**2;filledMean+=a;rawMean+=b;
     }
     return {matchedKnownOutcomes:n,positives:positive,medianBrier:n?filledLoss/n:null,
      withoutDefaultsBrier:n?rawLoss/n:null,pairedBrierDifference:n?(filledLoss-rawLoss)/n:null,
      medianMean:n?filledMean/n:null,withoutDefaultsMean:n?rawMean/n:null};
    };
    const affected=policy===MEDIAN_POLICY?rows.filter(r=>r.defaultedInputs.length>0):[];
    metrics[head]=paired(rows);affectedMetrics[head]=paired(affected);
    const changes=affected.filter(r=>validP(r.score?.[head])&&validP(r.scoreWithoutDefaults?.[head]))
       .map(r=>r.score[head]-r.scoreWithoutDefaults[head]);
    probabilityShift[head]={affectedRecordsWithPairedScores:changes.length,
      changedProbabilityRecords:changes.filter(d=>Math.abs(d)>1e-12).length,
      meanSignedChange:changes.length?changes.reduce((s,d)=>s+d,0)/changes.length:null,
      meanAbsoluteChange:changes.length?changes.reduce((s,d)=>s+Math.abs(d),0)/changes.length:null,
      maxAbsoluteChange:changes.length?Math.max(...changes.map(Math.abs)):null};
   }
   const defaultCounts={};
   for(const r of rows)if(policy===MEDIAN_POLICY)for(const k of r.defaultedInputs)defaultCounts[k]=(defaultCounts[k]??0)+1;
   byHorizon[h]={frozenRecords:rows.length,defaultedRecords:policy===MEDIAN_POLICY?rows.filter(r=>r.defaultedInputs.length>0).length:null,
    defaultedFieldCounts:defaultCounts,pairedOutcomeMetrics:metrics,
    defaultedRecordsOnlyPairedOutcomeMetrics:affectedMetrics,defaultedRecordsProbabilityShift:probabilityShift};
  }
  return {modelVersion,artifactSetSha256,policy,frozenRecords:rs.length,byHorizon,
   summary:policy==='UNKNOWN_OR_INVALID'?null:gradeRows(gs),
   calibration:policy==='UNKNOWN_OR_INVALID'?null:calibrationReport(gs),
   reviewCapacity:policy==='UNKNOWN_OR_INVALID'?null:frozenReviewCapacity(rs,gs,statuses)};
 });
 return {partitions,singleRecordedPolicy:partitions.length===1&&partitions[0].policy!=='UNKNOWN_OR_INVALID',
  mixedPolicy:partitions.length>1,independentOutcomeTruthVerified:false,
  pairedComparisonIsSameFrozenFlightAndLabel:true,prospectiveModelPromotionAllowed:false};
}

export async function readExperimentEvidence(store,{at=Date.now()}={}){
 if(!Number.isSafeInteger(at)||at<=0)fail('invalid readback clock');
 // Check the captured head both before and after copying. An in-progress
 // append can be retried later, never repaired by this report.
 const firstHead=await store.read('scores/head.json');
 const snap=memoryStore(),frozen=[],grades=[];
 const frozenFiles=(await store.list('scores/')).filter(p=>/^scores\/\d{4}-\d{2}-\d{2}\.jsonl$/.test(p)).sort();
 for(const path of frozenFiles){
  const raw=await store.read(path);
  frozen.push(...rows(raw));await snap.write(path,raw);
 }
 const finalHead=await store.read('scores/head.json');
 if(firstHead!==finalHead)fail('frozen head changed during readback; retry after current cycle');
 if(finalHead!==null)await snap.write('scores/head.json',finalHead);
 if(frozen.length&&finalHead===null)fail('frozen rows exist without a committed head');
 const chain=await verifyChain(snap);
 if(!chain.ok||chain.count!==frozen.length)fail('frozen chain failed exact-byte verification');
 const seen=new Set();
 for(const s of frozen){
  if(!s||!sha.test(s.hash??'')||seen.has(s.hash)||typeof s.flightKey!=='string'||!s.flightKey||
     !H.includes(s.horizon)||!Number.isSafeInteger(s.scoredAt)||!Number.isSafeInteger(s.departure)||
     s.scoredAt>=s.departure||s.scoredAt>at)fail('invalid or repeated frozen identity');
  seen.add(s.hash);
 }
 // Same exact snapshot of grade bytes and pointer. Catch a concurrent append,
 // censor or grade-pointer change; do not publish an inconsistent report.
 const firstDone=await store.read('grading/done.json');
 const files=(await store.list('grades/')).filter(p=>/^grades\/\d{4}-\d{2}-\d{2}\.jsonl$/.test(p)).sort();
 for(const path of files)grades.push(...rows(await store.read(path)));
 const finalDone=await store.read('grading/done.json');
 if(firstDone!==finalDone||await store.read('scores/head.json')!==finalHead)fail('evidence changed during report; retry after current cycle');
 const done=parse(finalDone)??{};
 if(!done||typeof done!=='object'||Array.isArray(done)||Object.values(done).some(v=>!['graded','no-outcome'].includes(v)))fail('invalid grade status file');
 const hashConflicts=conflictingFrozenHashes(frozen);
 const validGradeHash=g=>g&&typeof g.hash==='string'&&sha.test(g.hash);
 const candidates=grades.filter(validGradeHash);
 const recovery=recoverGradeReceipts(frozen,candidates,done,at,hashConflicts);
 const held=new Set(recovery.held);
 for(const g of candidates){
  // A known cancellation cannot be a known negative on either encompassing
  // disruption label. Unknown labels remain unknown.
  if(g.outcome?.cancel===1&&(g.outcome.dot===0||g.outcome.material===0))held.add(g.hash);
 }
 const admitted=candidates.filter(g=>seen.has(g.hash)&&!held.has(g.hash));
 const statuses=Object.create(null);
 for(const [hash,status] of Object.entries(recovery.coverageStatuses))if(seen.has(hash)&&!held.has(hash))statuses[hash]=status;
 const experiment=await readJson(store,'experiment/state.json',null);
 const binding=experiment?.modelBinding??null;
 const validBinding=typeof binding?.policy==='string'&&binding.policy.length>0&&sha.test(binding.artifactSetSha256??'');
 const official=frozen.filter(s=>validBinding&&s.modelVersion===binding.policy&&modelArtifactIdentity(s)===binding.artifactSetSha256);
 const officialHashes=new Set(official.map(s=>s.hash));
 const officialGrades=admitted.filter(g=>officialHashes.has(g.hash));
 const partitions=new Map();
 for(const s of frozen){
  const key=JSON.stringify([s.modelVersion??null,modelArtifactIdentity(s)]);
  partitions.set(key,(partitions.get(key)??0)+1);
 }
 const policyComparison=frozenInputPolicyComparison(official,officialGrades,statuses);
 const stateMatch=validBinding&&official.length===frozen.length;
 const poolAllowed=stateMatch&&(frozen.length===0||policyComparison.singleRecordedPolicy);
 return {
  schema:'travnr-pilot-experiment-verified-readback-v1',experiment,
  evidence:{chain,rawGradeRecords:grades.length,admittedGradeRecords:admitted.length,
   missingOrMalformedGradeHashRecords:grades.length-candidates.length,
   orphanGradeRecords:candidates.filter(g=>!seen.has(g.hash)).length,
   heldGradeHashes:held.size,readOnlyRecoveredGradePointers:recovery.recovered.filter(h=>!held.has(h)).length,
   unmatchedStatusPointers:Object.keys(done).filter(h=>!seen.has(h)).length,
   boundExperimentModel:validBinding?binding:null,allFrozenRowsMatchExperimentBinding:stateMatch,
   partitions:[...partitions].map(([key,frozenRows])=>{const [modelVersion,artifactSetSha256]=JSON.parse(key);return {modelVersion,artifactSetSha256,frozenRows};})},
  // No aggregate across versions is advertised as the experiment's result.
  summary:poolAllowed?gradeRows(officialGrades):null,
  calibration:poolAllowed?calibrationReport(officialGrades):null,
  frozenInputPolicyComparison:policyComparison,
  frozenOutcomeCoverage:frozenOutcomeCoverage(frozen,statuses),
  frozenReviewCapacity:poolAllowed?frozenReviewCapacity(frozen,admitted,statuses):null,
  officialBoundFrozenOutcomeCoverage:validBinding?frozenOutcomeCoverage(official,statuses):null,
  officialBoundGradeRecords:officialGrades.length,
  officialFrozenInputCoverage:validBinding?frozenShadowInputCoverage(official):null,
  independentOutcomeTruthVerified:false,allEligibleFlightCoverage:null,customerReady:false,
  note:poolAllowed?'Descriptive outcomes from locally joined grade receipts only; frozen denominator excludes never-frozen flights. Untagged legacy policy is not proof of deployment identity.':'Model or input-policy identity mixed, missing or invalid: pooled accuracy withheld. Inspect separate partitions.'
 };
}
