#!/usr/bin/env node
// E09: original saved V3.1 top-review-order robustness under TWO prespecified
// non-FAA missing-feature stresses on the same 40 selected archival vectors.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadModel,score,officialShadowBinding,OFFICIAL_SHADOW_ARTIFACT_SHA256} from '../server/live/scoring.mjs';
import {maskNonFaaExtraFamily} from './audit-pilot-e08-v31-nonfaa-family-stress.mjs';

export const FAMILIES=['nationalFeed','planeLegs'];
export const HEADS=['cancel','material','dot'],HORIZONS=[24,6,2];
const need=(p,msg)=>{if(!p)throw Error('PILOT_E09_V31_SOURCE_RANK_HOLD: '+msg)};
const sha=x=>createHash('sha256').update(x).digest('hex');
const finite=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;

/** Fixed top 10% of 40 archival rows, with deterministic original row-index ties.
 * No labels, hidden outcomes, route identities or priority promotion. */
export function compareFrozenReviewRank(baseline,masked,k){
 need(Array.isArray(baseline)&&Array.isArray(masked)&&baseline.length===masked.length&&
  baseline.length>=10&&baseline.length<=500&&Number.isSafeInteger(k)&&k>=1&&
  k<=Math.floor(baseline.length/2),'matched original score rows and fixed review capacity required');
 need(baseline.every(finite)&&masked.every(finite),'invalid calibrated score');
 const sorted=v=>v.map((score,row)=>({score,row})).sort((a,b)=>b.score-a.score||a.row-b.row)
   .map(r=>r.row);
 const before=sorted(baseline),after=sorted(masked),left=new Set(before.slice(0,k));
 const retained=after.slice(0,k).filter(x=>left.has(x)).length;
 const afterRank=new Map(after.map((id,pos)=>[id,pos]));
 const meanAbsRankDisplacement=before.reduce((sum,id,pos)=>
  sum+Math.abs(pos-afterRank.get(id)),0)/before.length;
 return {archivedInputs:before.length,fixedReviewSlots:k,
  topKRetained:retained,topKDisplaced:k-retained,
  topKOverlapFraction:retained/k,
  topKJaccard:retained/(2*k-retained),
  meanAbsoluteRankDisplacement:meanAbsRankDisplacement,
  originalFlightIdsOrOutcomeLabelsExposed:false,
  noUsefulReviewCaptureOrAccuracyMeasured:true};
}
export function auditV31SourceRankStability(){
 const bundle=loadModel(),bind=officialShadowBinding(bundle);
 need(bind.artifactSetSha256===OFFICIAL_SHADOW_ARTIFACT_SHA256,'official saved V3 model mismatch');
 const bytes=readFileSync(new URL('../models/combined/v3/parity.json.gz',import.meta.url));
 need(bytes.length>0&&bytes.length<30_000_000,'original archive size');
 const archive=JSON.parse(gunzipSync(bytes).toString('utf8'));
 need(Array.isArray(archive)&&archive.length===9,'exact original 9 head/horizon groups');
 const horizons=[];
 for(const h of HORIZONS){
  const groups=archive.filter(x=>x?.hours===h);
  need(groups.length===3&&['cancel','material','dot'].every(name=>
    groups.filter(g=>g.head===name).length===1),'ambiguous archived head population');
  const rows=groups.find(g=>g.head==='material')?.rows;
  need(Array.isArray(rows)&&rows.length===40,'fixed original material-group 40 input vectors');
  const originalText=JSON.stringify(rows);
  const before=Object.fromEntries(HEADS.map(x=>[x,[]]));
  const variants=Object.fromEntries(FAMILIES.map(f=>[f,{
   scores:Object.fromEntries(HEADS.map(x=>[x,[]])),finiteMaskCells:0,maskedInputRows:0}]));
  for(const row of rows){
   need(row?.input?.extra&&typeof row.input.extra==='object','original archived input');
   const orig=JSON.stringify(row.input),baseline=score(bundle,row.input,h);
   need(baseline.modelVersion===bind.policy&&baseline.horizonHours===h,'original current model');
   for(const key of HEADS){need(finite(baseline[key]),'invalid original probability');before[key].push(baseline[key]);}
   for(const family of FAMILIES){
    const stress=maskNonFaaExtraFamily(row.input,family);
    const after=score(bundle,stress.input,h);
    const o=variants[family];
    o.finiteMaskCells+=stress.changedFiniteFeatureCells;
    o.maskedInputRows+=Number(stress.changedFiniteFeatureCells>0);
    for(const key of HEADS){need(finite(after[key]),'invalid masked probability');o.scores[key].push(after[key]);}
   }
   need(JSON.stringify(row.input)===orig,'original model input changed');
  }
  need(JSON.stringify(rows)===originalText,'original parity archive modified');
  const families={};
  for(const family of FAMILIES){
   const x=variants[family],byHead={};
   for(const key of HEADS)byHead[key]=x.finiteMaskCells>0
    ?compareFrozenReviewRank(before[key],x.scores[key],4):null;
   families[family]={finiteMaskedExtraCells:x.finiteMaskCells,
    archivedInputsWithFiniteMask:x.maskedInputRows,
    status:x.finiteMaskCells?'MEASURED_COUNTERFACTUAL_RANKING':'NO_FINITE_SOURCE_VALUES_NOT_TESTABLE',
    byHead,
    noOriginalSourceOutageOrAccuracyCertified:true};
  }
  horizons.push({horizonHours:h,originalArchivedInputRows:rows.length,
    fixedTenPercentAdvisorSlots:4,families});
 }
 return {schema:'travnr-pilot-e09-official-v31-archival-top10-source-rank-v1',
  status:'RESEARCH_ONLY_RANKING_COUNTERFACTUAL',originalModelArtifactSetSha256:bind.artifactSetSha256,
  compressedArchiveSha256:sha(bytes),originalArchivedHorizonInputs:120,
  actualNewBaseModelFits:0,sourceMasksSelectedFromOutcomeLabels:false,
  modelWeightsOrProbabilityMappingAltered:false,providerOutagesActuallyObserved:false,
  reviewCaptureAccuracyOrCommercialEfficacyMeasured:false,customerReady:false,modelPromotionAllowed:false,
  horizons};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2);
 need(args.length===2&&args[0]==='--out'&&/^[A-Za-z0-9_./-]+\.json$/.test(args[1])&&
  !args[1].split('/').includes('..'),'bounded --out JSON required');
 const out=auditV31SourceRankStability();
 mkdirSync(dirname(resolve(args[1])),{recursive:true});
 writeFileSync(resolve(args[1]),JSON.stringify(out,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const h of out.horizons)console.log('E09_V31_SOURCE_RANK_RESEARCH_ONLY',JSON.stringify(h));
}
