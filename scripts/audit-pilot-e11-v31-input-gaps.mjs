#!/usr/bin/env node
// E11 follow-on: diagnose missing inputs of the ACTUAL saved V3.1 model.
// Reads the nine preserved model components and bounded archived parity vectors.
// No network, outcomes, customer records, paid source, retraining or promotion.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadModel,score,officialShadowBinding,OFFICIAL_SHADOW_ARTIFACT_SHA256} from '../server/live/scoring.mjs';
import {featureFamily} from '../server/live/provenance.mjs';

const HORIZONS=[24,6,2],HEADS=['cancel','material','dot'];
const FAIL=(why)=>{throw Error('PILOT_E11_SAVED_INPUT_GAP_HOLD: '+why)};
const need=(ok,why)=>{if(!ok)FAIL(why)};
const validName=x=>typeof x==='string'&&/^[a-z][a-z0-9_]*$/.test(x);
const sha=x=>createHash('sha256').update(x).digest('hex');
const unionNames=head=>[...new Set(['nonFiniteFeatureNames','implicitDefaultNames','structuralWarningNames']
  .flatMap(k=>head[k]))];
/** Aggregates only existing scorer's all-head completeness witnesses.
 * A family is counted once per archived row, even when several columns are missing. */
export function summarizeMissingSources(scores){
 need(Array.isArray(scores)&&scores.length>0&&scores.length<=500,'bounded scored archive required');
 const perFeature=new Map(),families=new Map(),heads={};
 for(const h of HEADS)heads[h]={incompleteRows:0,missingFeatureCells:0,
   nonFiniteCells:0,implicitDefaultCells:0,structuralWarningCells:0,
   explicitInputKnownCells:0,totalFeatureCells:0};
 const familySignatures=new Map(),singleFamilyRestorable=new Map();
 let incompleteRows=0,missingFeatureCells=0,unmappedRows=0;
 for(const s of scores){
  need(s&&typeof s.complete==='boolean'&&Array.isArray(s.missingInputs)&&
    s.coverageByHead&&typeof s.coverageByHead==='object','scorer completeness witness missing');
  const all=new Set(),why=new Map();
  for(const h of HEADS){
   const c=s.coverageByHead[h];
   need(c&&Array.isArray(c.components)&&c.components.length===1&&
       Number.isSafeInteger(c.total)&&c.total>0&&Number.isSafeInteger(c.explicitInputKnown)&&
       c.explicitInputKnown>=0&&c.explicitInputKnown<=c.total,
       'missing or invalid saved head '+h);
   for(const key of ['nonFiniteFeatureNames','implicitDefaultNames','structuralWarningNames']){
    need(Array.isArray(c[key])&&c[key].every(validName)&&new Set(c[key]).size===c[key].length,
      'malformed or duplicate head reason names');
   }
   const n=unionNames(c);
   need(n.every(validName)&&new Set(n).size===n.length,'malformed head field names');
   heads[h].incompleteRows+=Number(n.length>0);
   heads[h].missingFeatureCells+=n.length;
   heads[h].nonFiniteCells+=c.nonFiniteFeatureNames.length;
   heads[h].implicitDefaultCells+=c.implicitDefaultNames.length;
   heads[h].structuralWarningCells+=c.structuralWarningNames.length;
   heads[h].explicitInputKnownCells+=c.explicitInputKnown;
   heads[h].totalFeatureCells+=c.total;
   for(const [reason,key] of [['nonFiniteFeatureNames','nonFinite'],['implicitDefaultNames','implicitDefault'],['structuralWarningNames','structuralWarning']]){
    for(const name of c[reason]){
     all.add(name);if(!why.has(name))why.set(name,new Set());why.get(name).add(key);
    }
   }
  }
  need(s.missingInputs.length===all.size&&new Set(s.missingInputs).size===all.size&&
       s.missingInputs.every(n=>validName(n)&&all.has(n))&&
       s.complete===(all.size===0),'inconsistent or forged all-head completeness');
  incompleteRows+=Number(!s.complete);missingFeatureCells+=all.size;
  const badFamilies=new Set();
  for(const name of all){
   const family=featureFamily(name);
   need(typeof family==='string'&&family.length>0,'invalid source-family classifier');
   badFamilies.add(family);
   if(!perFeature.has(name))perFeature.set(name,{name,sourceFamily:family,
      missingRows:0,nonFiniteRows:0,implicitDefaultRows:0,structuralWarningRows:0});
   const r=perFeature.get(name);r.missingRows++;
   for(const key of why.get(name))r[key+'Rows']++;
  }
  if(badFamilies.has('unmapped'))unmappedRows++;
  if(badFamilies.size){
   const signature=[...badFamilies].sort().join('+');
   familySignatures.set(signature,(familySignatures.get(signature)||0)+1);
   if(badFamilies.size===1&&!badFamilies.has('unmapped')){
    const family=[...badFamilies][0];
    singleFamilyRestorable.set(family,(singleFamilyRestorable.get(family)||0)+1);
   }
  }
  for(const family of badFamilies)families.set(family,(families.get(family)||0)+1);
 }
 const rows=scores.length;
 return {archivedHorizonInputs:rows,incompleteInputs:incompleteRows,
  completeInputs:rows-incompleteRows,totalMissingFeatureOccurrencesAcrossInputs:missingFeatureCells,
  allHeadMissingInputShare:incompleteRows/rows,
  sourceFamiliesByAffectedArchivedRows:Object.fromEntries([...families].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))),
  unmappedFamilyAffectedRows:unmappedRows,
  incompleteInputFamilySignatures:Object.fromEntries([...familySignatures].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))),
  hypotheticalSingleFamilyOnlyGapRows:Object.fromEntries([...singleFamilyRestorable].sort((a,b)=>a[0].localeCompare(b[0]))),
  singleFamilyOnlyGapIsNotSourceRecoveryOrQualifiedScoring:true,
  byHead:Object.fromEntries(Object.entries(heads).map(([h,v])=>[h,{...v,
    explicitInputShare:v.totalFeatureCells?v.explicitInputKnownCells/v.totalFeatureCells:null}])),
  missingFeatures:[...perFeature.values()].sort((a,b)=>b.missingRows-a.missingRows||a.name.localeCompare(b.name)),
  perFamilyCountsAreOverlappingNotDistinctFlights:true,
  missingDoesNotEstablishSourceCause:true,
  finiteInputDoesNotEstablishOriginalSourceRightsOrCutoff:true};
}
export function auditV31ArchivedInputGaps(){
 const bundle=loadModel(),binding=officialShadowBinding(bundle);
 need(binding.artifactSetSha256===OFFICIAL_SHADOW_ARTIFACT_SHA256,'official saved weights mismatch');
 const bytes=readFileSync(new URL('../models/combined/v3/parity.json.gz',import.meta.url));
 need(bytes.length>0&&bytes.length<30_000_000,'invalid bounded saved archive');
 const original=JSON.parse(gunzipSync(bytes).toString('utf8'));
 need(Array.isArray(original)&&original.length===9,'expected all original horizon/head groups');
 const byHorizon=[];
 for(const h of HORIZONS){
  const groups=original.filter(x=>x?.hours===h);
  need(groups.length===3&&HEADS.every(head=>groups.filter(g=>g.head===head).length===1),
    'missing or duplicate archived head');
  const rows=groups.find(g=>g.head==='material').rows;
  need(Array.isArray(rows)&&rows.length===40,'exact fixed 40 archival inputs required');
  const snapshot=JSON.stringify(rows);
  const scores=rows.map(row=>{
   need(row?.input?.extra&&typeof row.input.extra==='object','malformed archived input');
   const s=score(bundle,row.input,h);
   need(s.horizonHours===h&&s.modelVersion===binding.policy,'actual policy mismatch');
   need(['z_o_plan','z_d_plan','z_in_o_plan'].every(k=>s.qualifiedInput.extra[k]===null),
      'original FAA plan clock quarantine not applied');
   return s;
  });
  need(JSON.stringify(rows)===snapshot,'original parity rows mutated');
  byHorizon.push({horizonHours:h,...summarizeMissingSources(scores)});
 }
 return {schema:'travnr-pilot-e11-official-v31-archived-input-gaps-v1',
  status:'ACTUAL_SAVED_MODEL_INPUT_GAP_CENSUS_ARCHIVE_ONLY',modelBinding:binding,
  originalParityCompressedSha256:sha(bytes),
  sampledArchivedHorizonInputs:byHorizon.reduce((x,h)=>x+h.archivedHorizonInputs,0),
  byHorizon,actualNewModelFitCount:0,weightsOrScoringAltered:false,
  originalSourceReceiptVerified:false,independentProspectiveAccuracyMeasured:false,
  customerReady:false,modelPromotionAllowed:false,
  sourceQualifyingOutputProduced:false,
  conclusionsLimitedToSelectedArchivedMaterialHeadParityRows:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2);
 need(args.length===2&&args[0]==='--out'&&/^[A-Za-z0-9_./-]+\.json$/.test(args[1])&&
  !args[1].split('/').includes('..'),'one bounded --out JSON destination required');
 const report=auditV31ArchivedInputGaps();
 mkdirSync(dirname(resolve(args[1])),{recursive:true});
 writeFileSync(resolve(args[1]),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const h of report.byHorizon)
  console.log('E11_OFFICIAL_SAVED_INPUT_GAP_CENSUS',JSON.stringify({horizonHours:h.horizonHours,
    archivedInputs:h.archivedHorizonInputs,incomplete:h.incompleteInputs,
    familyAffectedCounts:h.sourceFamiliesByAffectedArchivedRows,
    topMissingFeatures:h.missingFeatures.slice(0,15)}));
}
