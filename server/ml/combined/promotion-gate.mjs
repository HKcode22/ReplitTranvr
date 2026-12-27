// Blind-month evaluation and signed release admission. No network or promotion side effect.
import {createHash,createPublicKey,verify} from 'node:crypto';
const SCHEMA='travnr-blind-month-v1';
export const HORIZONS=['120','360','1440'];
export const HEADS=['cancel','material','dot'];
const PIN=/^[a-f0-9]{64}$/;
const ISO_DAY=/^\d{4}-\d{2}-\d{2}$/;
const need=(b,m)=>{if(!b)throw Error('PILOT_BLIND_MONTH_REFUSED: '+m);};
const sha=x=>createHash('sha256').update(x).digest('hex');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const finite=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0&&p<=1;
const isDay=s=>typeof s==='string'&&ISO_DAY.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const utc=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const same=(a,b)=>a?.policy===b?.policy&&a?.artifactSetSha256===b?.artifactSetSha256;
export const digest=sha;
export const proofKeys=['monthPreviouslyUnexposed','originalSourceCutoffsVerified','scoresFrozenBeforeOutcomes','independentOutcomeLabels','sameCompleteEligibleRoster','noFinalTailLeakage','noCandidateTuningAfterFreeze','fullMonthMatured'];
export function monthBounds(month){
 need(typeof month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'month');
 const first=month+'-01',start=Date.parse(first+'T00:00:00Z');
 const next=new Date(start);next.setUTCMonth(next.getUTCMonth()+1);
 return {first,start,end:+next,days:(+next-start)/86400000};
}
function model(m,first){
 need(exact(m,['policy','artifactSetSha256','codeSha','fitThrough','calibrationThrough','exposedThrough'])&&
  typeof m.policy==='string'&&/^[a-z0-9][a-z0-9.-]{1,100}$/.test(m.policy)&&PIN.test(m.artifactSetSha256)&&/^[a-f0-9]{40}$/.test(m.codeSha)&&
  ['fitThrough','calibrationThrough','exposedThrough'].every(k=>isDay(m[k])&&m[k]<first)&&
  m.fitThrough<=m.calibrationThrough,'model lineage or chronological overlap');
}
export function validateProtocol(p){
 need(exact(p,['schema','month','registeredAtUtc','incumbent','candidate','cohortDefinitionSha256','sourceContractSha256'])&&p.schema===SCHEMA,'protocol shape');
 const b=monthBounds(p.month);
 need(utc(p.registeredAtUtc)&&Date.parse(p.registeredAtUtc)<b.start,'protocol not frozen before blind month');
 model(p.incumbent,b.first);model(p.candidate,b.first);
 need(!same(p.incumbent,p.candidate)&&PIN.test(p.cohortDefinitionSha256)&&PIN.test(p.sourceContractSha256),'distinct candidate and source commitments');
 return b;
}
function signed(raw,signature,pem){
 need(typeof raw==='string'&&typeof signature==='string'&&typeof pem==='string'&&raw.length<=2_000_000,'signature input');
 const key=createPublicKey(pem);need(key.asymmetricKeyType==='ed25519','independent Ed25519 review key required');
 need(/^[A-Za-z0-9+/]+={0,2}$/.test(signature)&&Buffer.from(signature,'base64').length===64&&verify(null,Buffer.from(raw),key,Buffer.from(signature,'base64')),'invalid independent signature');
 return JSON.parse(raw);
}
function proof(a,pHash,rowsHash,b){
 need(exact(a,['schema','protocolSha256','rowEvidenceSha256','reviewedAtUtc','proofs'])&&a.schema===SCHEMA&&
  a.protocolSha256===pHash&&a.rowEvidenceSha256===rowsHash&&PIN.test(rowsHash)&&utc(a.reviewedAtUtc)&&Date.parse(a.reviewedAtUtc)>=b.end&&
  exact(a.proofs,proofKeys)&&proofKeys.every(k=>a.proofs[k]===true),'independent evidence or maturity incomplete');
}
function metric(rows,head,h){
 const scored=rows.filter(r=>r.predictions[h].incumbent[head]!==null);
 const known=scored.filter(r=>r.labels[head]!==null);
 const events=known.reduce((n,r)=>n+r.labels[head],0);
 const eligibleEvents=rows.reduce((n,r)=>n+(r.labels[head]===1),0);
 const unknown=rows.filter(r=>r.labels[head]===null).length;
 const eligible=rows.length,byDay=new Map();
 for(const r of rows){if(!byDay.has(r.date))byDay.set(r.date,[]);byDay.get(r.date).push(r);}
 function grade(which){
   let sum=0;const bins=Array.from({length:10},()=>[0,0,0]);
   for(const r of known){const p=r.predictions[h][which][head],y=r.labels[head];sum+=(p-y)**2;const a=bins[Math.min(9,Math.floor(p*10))];a[0]++;a[1]+=p;a[2]+=y;}
   let caught=0,unknownReviews=0,reviews=0,slots=0;
   for(const day of byDay.values()){
     const cap=Math.ceil(day.length*.1);slots+=cap;
     const rank=day.filter(r=>r.predictions[h][which][head]!==null).sort((a,b)=>b.predictions[h][which][head]-a.predictions[h][which][head]||a.key.localeCompare(b.key)).slice(0,cap);
     reviews+=rank.length;
     for(const r of rank){caught+=Number(r.labels[head]===1);unknownReviews+=Number(r.labels[head]===null);}
   }
   return {brier:known.length?sum/known.length:null,ece:known.length?bins.reduce((n,a)=>n+Math.abs(a[1]-a[2]),0)/known.length:null,caught,unknownReviews,reviews,slots};
 }
 return {eligible,scored:scored.length,known:known.length,events,eligibleEvents,unknown,incumbent:grade('incumbent'),candidate:grade('candidate')};
}
function checkCell(c){
 const keys=['eligible','scored','known','events','eligibleEvents','unknown','incumbent','candidate'];
 need(exact(c,keys)&&keys.slice(0,6).every(k=>Number.isSafeInteger(c[k])&&c[k]>=0),'invalid cell counts');
 need(c.eligible>0&&c.scored<=c.eligible&&c.known<=c.scored&&c.events<=c.known&&c.eligibleEvents>=c.events&&c.eligibleEvents<=c.eligible-c.unknown&&c.unknown<=c.eligible,'cell census');
 for(const x of [c.incumbent,c.candidate]){
   need(exact(x,['brier','ece','caught','unknownReviews','reviews','slots'])&&['caught','unknownReviews','reviews','slots'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)&&
     (x.brier===null||finite(x.brier))&&(x.ece===null||finite(x.ece))&&x.caught<=c.events&&x.unknownReviews<=c.unknown&&x.caught+x.unknownReviews<=x.reviews&&x.reviews<=x.slots&&x.slots<=c.eligible,'cell metric');
 }
 need(c.incumbent.slots===c.candidate.slots&&c.incumbent.reviews===c.candidate.reviews,'unmatched review budgets');
 const enough=c.scored/c.eligible>=.95&&c.unknown/c.eligible<=.02&&c.events>=100&&c.known-c.events>=100&&c.incumbent.brier!==null&&c.candidate.brier!==null&&c.incumbent.ece!==null&&c.candidate.ece!==null;
 const noninferior=enough&&c.candidate.brier<=c.incumbent.brier+1e-12&&c.candidate.ece<=c.incumbent.ece+.005&&c.candidate.caught>=c.incumbent.caught+c.incumbent.unknownReviews;
 const strict=noninferior&&c.candidate.brier<c.incumbent.brier-1e-12&&c.candidate.caught>c.incumbent.caught+c.incumbent.unknownReviews;
 return {enough,noninferior,strict};
}
export function assessCells(cells,rosterRows){
 need(exact(cells,HORIZONS)&&Number.isSafeInteger(rosterRows)&&rosterRows>0,'cell grid');
 const detail={};
 for(const h of HORIZONS){
   need(exact(cells[h],HEADS),'missing head');
   detail[h]={};
   for(const k of HEADS){need(cells[h][k].eligible===rosterRows,'unmatched roster');detail[h][k]=checkCell(cells[h][k]);}
 }
 const noRegression=HORIZONS.every(h=>HEADS.every(k=>detail[h][k].noninferior));
 const primaryWin=['cancel','material'].some(k=>detail['120'][k].strict);
 return {pass:noRegression&&primaryWin,noRegression,primaryWin,detail};
}
export function evaluateBlindMonth({protocolRaw,protocolSignature,attestationRaw,attestationSignature,rowsRaw,reviewKey}){
 const p=signed(protocolRaw,protocolSignature,reviewKey),b=validateProtocol(p);
 need(typeof rowsRaw==='string'&&Buffer.byteLength(rowsRaw)<=200*1024*1024,'bounded anonymous row evidence');
 const protocolSha256=sha(protocolRaw),rowEvidenceSha256=sha(rowsRaw),a=signed(attestationRaw,attestationSignature,reviewKey);
 proof(a,protocolSha256,rowEvidenceSha256,b);
 const seen=new Set(),days=new Set(),rows=[];
 for(const line of rowsRaw.split('\n')){
   if(!line.trim())continue;
   const r=JSON.parse(line);
   need(exact(r,['key','date','labels','predictions'])&&PIN.test(r.key)&&!seen.has(r.key)&&isDay(r.date)&&r.date.slice(0,7)===p.month&&exact(r.labels,HEADS)&&exact(r.predictions,HORIZONS),'invalid or duplicate anonymous scheduled row');
   seen.add(r.key);days.add(r.date);
   need(HEADS.every(k=>[0,1,null].includes(r.labels[k]))&&!(r.labels.cancel===1&&(r.labels.material===0||r.labels.dot===0)),'target definition conflict');
   for(const h of HORIZONS){
     const x=r.predictions[h];
     need(exact(x,['incumbent','candidate'])&&exact(x.incumbent,HEADS)&&exact(x.candidate,HEADS),'prediction grid');
     for(const k of HEADS)need((x.incumbent[k]===null&&x.candidate[k]===null)||(finite(x.incumbent[k])&&finite(x.candidate[k])),'unmatched or invalid score support');
     for(const m of [x.incumbent,x.candidate])need(!(m.cancel!==null&&((m.material!==null&&m.cancel>m.material+1e-10)||(m.dot!==null&&m.cancel>m.dot+1e-10))),'incoherent probability heads');
   }
   rows.push(r);
 }
 need(rows.length>0&&days.size===b.days,'full calendar month roster required');
 const cells=Object.fromEntries(HORIZONS.map(h=>[h,Object.fromEntries(HEADS.map(k=>[k,metric(rows,k,h)]))]));
 const assessment=assessCells(cells,rows.length);
 return {schema:SCHEMA,protocolSha256,rowEvidenceSha256,attestationSha256:sha(attestationRaw),month:p.month,
   incumbent:p.incumbent,candidate:p.candidate,rosterRows:rows.length,calendarDays:days.size,cells,assessment,
   promotionAutomatic:false,customerReady:false};
}
// CI uses independently signed aggregate after reviewer ran the above on the
// private row file. The trusted key must already be in the prior release policy.
export function verifyPromotionReceipt({receipt,reviewKey,incumbent,candidate}){
 need(exact(receipt,['protocolRaw','protocolSignature','attestationRaw','attestationSignature','reportRaw','reportSignature']),'receipt shape');
 const p=signed(receipt.protocolRaw,receipt.protocolSignature,reviewKey),b=validateProtocol(p);
 const a=signed(receipt.attestationRaw,receipt.attestationSignature,reviewKey);
 const r=signed(receipt.reportRaw,receipt.reportSignature,reviewKey);
 need(exact(r,['schema','protocolSha256','rowEvidenceSha256','attestationSha256','month','incumbent','candidate','rosterRows','calendarDays','cells','assessment','promotionAutomatic','customerReady'])&&
   r.schema===SCHEMA&&r.protocolSha256===sha(receipt.protocolRaw)&&r.attestationSha256===sha(receipt.attestationRaw)&&r.month===p.month&&
   r.calendarDays===b.days&&JSON.stringify(r.incumbent)===JSON.stringify(p.incumbent)&&JSON.stringify(r.candidate)===JSON.stringify(p.candidate)&&
   same(p.incumbent,incumbent)&&same(p.candidate,candidate)&&r.promotionAutomatic===false&&r.customerReady===false,'signed result/model mismatch');
 proof(a,r.protocolSha256,r.rowEvidenceSha256,b);
 const assessment=assessCells(r.cells,r.rosterRows);
 need(assessment.pass&&JSON.stringify(assessment)===JSON.stringify(r.assessment),'no blind-month win under fixed policy');
 return {eligibleForReviewedReplacement:true,month:r.month,reportSha256:sha(receipt.reportRaw),customerReady:false};
}
