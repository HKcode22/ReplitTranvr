#!/usr/bin/env node
// Fixed no-label stress audit of the actual PR #1170 six-hour candidate.
// Archive groups are parity inputs, not distinct flights or a validation roster.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadModel,loadedModelIdentity,savedModelIdentity} from '../server/live/scoring.mjs';
import {scoreCombined} from '../server/ml/combined/combined-model.mjs';
import {featureVector} from '../server/ml/combined/features.mjs';
import {probability,isotonic} from '../server/ml/combined/lightgbm-text.mjs';
import {LAMP_KEYS} from '../server/live/lamp.mjs';
import {exactShadow6Horizon} from '../server/live/shadow-6h-evidence.mjs';
import {canonical} from '../server/live/util.mjs';

const HEADS=['cancel','material','dot'];
const SCENARIOS={ORIGIN_LAMP_NULL:LAMP_KEYS.filter(k=>k.startsWith('z_o_')),
 DESTINATION_LAMP_NULL:LAMP_KEYS.filter(k=>k.startsWith('z_d_')),ALL_LAMP_NULL:LAMP_KEYS};
const need=(v,reason)=>{if(!v)throw Error('E08_LAMP_CANDIDATE_AUDIT_HOLD: '+reason)};
const valid=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const hash=b=>createHash('sha256').update(b).digest('hex');
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function maskLamp(input,keys){
 need(object(input)&&object(input.extra),'missing archived extra input');
 need(Array.isArray(keys)&&keys.length>0&&new Set(keys).size===keys.length&&keys.every(k=>LAMP_KEYS.includes(k)),'invalid fixed mask');
 const extra={...input.extra};let finite=0;
 for(const k of keys){finite+=Number(Number.isFinite(extra[k]));extra[k]=null;}
 return {input:{...input,extra},maskedCells:keys.length,originalFiniteCells:finite};
}
export function coherence(rows){
 need(Array.isArray(rows)&&rows.length>0&&rows.length<=500,'bounded nonempty archive group');
 for(const r of rows)need(object(r)&&HEADS.every(k=>valid(r[k])),'invalid head probability');
 const gaps=rows.map(r=>Math.max(0,r.cancel-r.material));
 return {rows:rows.length,strictViolations:gaps.filter(x=>x>0).length,
  toleranceViolations:gaps.filter(x=>x>1e-10).length,maximumExcess:Math.max(...gaps),
  meanPositiveExcess:avg(gaps.filter(x=>x>0)),meanProbability:Object.fromEntries(HEADS.map(k=>[k,avg(rows.map(r=>r[k]))]))};
}
// Stable fixed-capacity review rank; archive position breaks ties, not outcomes.
export function rankChange(before,after,head){
 need(HEADS.includes(head)&&Array.isArray(before)&&Array.isArray(after)&&before.length===after.length&&before.length>0&&before.length<=500,'rank roster mismatch');
 need([...before,...after].every(r=>object(r)&&valid(r[head])),'invalid rank probability');
 const slots=Math.max(1,Math.ceil(before.length*.1));
 const top=a=>a.map((r,i)=>({i,p:r[head]})).sort((a,b)=>b.p-a.p||a.i-b.i).slice(0,slots).map(r=>r.i);
 const old=top(before),next=new Set(top(after)),retained=old.filter(i=>next.has(i)).length;
 const delta=before.map((r,i)=>Math.abs(r[head]-after[i][head]));
 return {slots,retained,replaced:slots-retained,changedRows:delta.filter(x=>x>1e-12).length,
  meanAbsoluteChange:avg(delta),maximumAbsoluteChange:Math.max(...delta)};
}
// Hash exact canonical input objects, not labels, row identities or model outputs.
// Distinct input vectors are not necessarily distinct operating flights.
export function archiveInputCensus(groups){
 need(Array.isArray(groups)&&groups.length>0&&groups.length<=3,'bounded archive groups');
 const seen=new Set(),byGroup=[];
 for(const g of groups){
  need(object(g)&&HEADS.includes(g.head)&&Array.isArray(g.rows)&&g.rows.length>0&&g.rows.length<=500,'invalid census group');
  const hashes=g.rows.map(r=>{need(object(r?.input),'invalid census input');return hash(canonical(r.input));});
  const set=new Set(hashes);for(const h of set)seen.add(h);
  byGroup.push({head:g.head,rows:hashes.length,distinctInputObjects:set.size,orderedInputDigest:hash(canonical(hashes))});
 }
 return {totalHeadInputReferences:byGroup.reduce((n,g)=>n+g.rows,0),distinctInputObjects:seen.size,
  sameOrderedInputsAcrossHeads:new Set(byGroup.map(g=>g.orderedInputDigest)).size===1,byGroup,
  uniqueOperatingFlights:null};
}
function nativeScores(bundle,h,input){
 const raw={},calibrated=scoreCombined(bundle,input,6);
 need(calibrated.horizonHours===6&&typeof calibrated.abstain==='boolean','wrong scored horizon/support');
 for(const k of HEADS){
  const c=h.heads[k][0];
  raw[k]=probability(c.model,featureVector(c.meta,input));
  need(valid(raw[k])&&valid(calibrated[k])&&Math.abs(isotonic(c.meta.isotonic,raw[k])-calibrated[k])<=1e-12,'native calibration parity failed');
 }
 return {raw,calibrated};
}
export function auditLampCandidate(){
 const dir=fileURLToPath(new URL('../models/candidates/ui6h-lamp-2026-10/',import.meta.url));
 const bundle=loadModel(dir),identity=loadedModelIdentity(bundle);
 need(JSON.stringify(identity)===JSON.stringify(savedModelIdentity(dir)),'loaded artifact readback differs');
 need(identity.version==='travnr-combined-ui6h-lamp-2026-10'&&bundle.manifest.shadowOnly===true&&bundle.manifest.candidate===true&&identity.componentCount===3&&identity.horizonsHours.length===1&&identity.horizonsHours[0]===6,'wrong candidate package');
 const h=exactShadow6Horizon(bundle);
 for(const k of HEADS)need(h.heads[k].length===1&&h.heads[k][0].kind==='lgbm','expected one native LightGBM component per head');
 const featureCounts=Object.fromEntries(HEADS.map(k=>[k,{total:h.heads[k][0].meta.features.length,
  lamp:LAMP_KEYS.filter(f=>h.heads[k][0].meta.features.includes(f)).length}]));
 need(HEADS.every(k=>featureCounts[k].lamp>0)&&LAMP_KEYS.every(f=>HEADS.some(k=>h.heads[k][0].meta.features.includes(f))),'expected LAMP feature family');
 const bytes=readFileSync(resolve(dir,'parity.json.gz'));
 need(bytes.length>0&&bytes.length<=30_000_000,'archive compressed bounds');
 const fixtures=JSON.parse(gunzipSync(bytes,{maxOutputLength:60_000_000}).toString('utf8'));
 need(Array.isArray(fixtures)&&fixtures.length===3&&HEADS.every(k=>fixtures.filter(g=>g?.head===k&&g.hours===6&&g.component===0).length===1),'exact three original parity groups');
 const census=archiveInputCensus(fixtures);
 const reducedDir=fileURLToPath(new URL('../models/candidates/ui6h-av-2026-10/',import.meta.url));
 const reduced=loadModel(reducedDir),reducedIdentity=loadedModelIdentity(reduced);
 need(JSON.stringify(reducedIdentity)===JSON.stringify(savedModelIdentity(reducedDir)),'reduced artifact readback differs');
 need(reducedIdentity.version==='travnr-combined-ui6h-av-2026-10'&&reduced.manifest.candidate===true&&reduced.manifest.shadowOnly===true&&reducedIdentity.componentCount===3&&reducedIdentity.horizonsHours.length===1&&reducedIdentity.horizonsHours[0]===6,'wrong reduced candidate');
 need(canonical(bundle.manifest.label)===canonical(reduced.manifest.label),'candidate target definitions differ');
 const rh=exactShadow6Horizon(reduced);
 for(const k of HEADS)need(rh.heads[k].length===1&&rh.heads[k][0].kind==='lgbm'&&rh.heads[k][0].meta.features.every(n=>!LAMP_KEYS.includes(n)),'reduced candidate must not read LAMP features');
 const groups=[];
 for(const g of fixtures){
  need(Array.isArray(g.rows)&&g.rows.length>=30&&g.rows.length<=500,'bounded parity group');
  const original=JSON.stringify(g.rows),base=[],reducedScores=[],masks=Object.fromEntries(Object.keys(SCENARIOS).map(k=>[k,{scores:[],maskedCells:0,originalFiniteCells:0}]));
  let maxRawParityError=0;
  for(const row of g.rows){
   need(object(row)&&object(row.input)&&object(row.input.extra)&&valid(row.p),'invalid archive input');
   const b=nativeScores(bundle,h,row.input);base.push(b);
   const q=nativeScores(reduced,rh,row.input),qNull=nativeScores(reduced,rh,maskLamp(row.input,LAMP_KEYS).input);
   need(canonical(q)===canonical(qNull),'reduced candidate changed under LAMP-only mask');reducedScores.push(q);
   maxRawParityError=Math.max(maxRawParityError,Math.abs(b.raw[g.head]-row.p));
   need(maxRawParityError<1e-6,'Python parity tolerance');
   for(const [name,keys] of Object.entries(SCENARIOS)){
    const m=maskLamp(row.input,keys),z=masks[name];z.scores.push(nativeScores(bundle,h,m.input));
    z.maskedCells+=m.maskedCells;z.originalFiniteCells+=m.originalFiniteCells;
   }
  }
  need(JSON.stringify(g.rows)===original,'archive inputs mutated');
  const summary=a=>({raw:coherence(a.map(r=>r.raw)),calibrated:coherence(a.map(r=>r.calibrated)),
    supportAbstentionRows:a.filter(r=>r.calibrated.abstain).length});
  groups.push({archiveHead:g.head,rows:g.rows.length,maxRawParityError,baseline:summary(base),
   reducedCandidate:{...summary(reducedScores),allLampMaskInvariant:true,
    rankVsFull:Object.fromEntries(HEADS.map(k=>[k,rankChange(base.map(x=>x.calibrated),reducedScores.map(x=>x.calibrated),k)])),
    rankVsMasked:Object.fromEntries(HEADS.map(k=>[k,rankChange(masks.ALL_LAMP_NULL.scores.map(x=>x.calibrated),reducedScores.map(x=>x.calibrated),k)]))},
   scenarios:Object.fromEntries(Object.entries(masks).map(([name,z])=>[name,{
    maskedCells:z.maskedCells,originalFiniteCells:z.originalFiniteCells,...summary(z.scores),
    calibratedRankChange:Object.fromEntries(HEADS.map(k=>[k,rankChange(base.map(x=>x.calibrated),z.scores.map(x=>x.calibrated),k)]))}]))});
 }
 return {schema:'travnr-e08-lamp-candidate-archive-v2',identity,reducedIdentity,census,archiveCompressedSha256:hash(bytes),featureCounts,groups,
  reducedCandidateSelected:false,reducedCandidateAccuracyMeasured:false,
  archiveRowsNotIndependentFlights:true,uniqueFlightCount:null,actualNewModelFits:0,newCalibrationFits:0,
  actualSourceOutage:false,actualOriginalSourceReceiptVerified:false,independentProspectiveAccuracyMeasured:false,
  outcomeLabelsAccessed:false,selectionPerformed:false,projectionApplied:false,modelPromotionAllowed:false,customerReady:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const a=process.argv.slice(2);need(a.length===2&&a[0]==='--out'&&/^[A-Za-z0-9_./-]+\.json$/.test(a[1])&&!a[1].split('/').includes('..'),'one --out JSON path');
 const report=auditLampCandidate();mkdirSync(dirname(resolve(a[1])),{recursive:true});
 writeFileSync(resolve(a[1]),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('E08_LAMP_CANDIDATE_IDENTITY',JSON.stringify(report.identity));
 console.log('E08_LAMP_REDUCED_IDENTITY',JSON.stringify(report.reducedIdentity));
 console.log('E08_LAMP_ARCHIVE_CENSUS',JSON.stringify(report.census));
 for(const g of report.groups)console.log('E08_LAMP_CANDIDATE_GROUP',JSON.stringify(g));
}
