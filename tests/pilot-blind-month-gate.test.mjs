import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {evaluateBlindMonth,verifyPromotionReceipt,digest,proofKeys,HORIZONS,HEADS} from '../server/ml/combined/promotion-gate.mjs';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const reviewKey=publicKey.export({type:'spki',format:'pem'}).toString();
const sig=s=>sign(null,Buffer.from(s),privateKey).toString('base64');
const model=(policy,c)=>({policy,artifactSetSha256:c.repeat(64),codeSha:c.repeat(40),fitThrough:'2026-08-31',calibrationThrough:'2026-09-30',exposedThrough:'2026-10-31'});
const protocol={schema:'travnr-blind-month-v1',month:'2027-01',registeredAtUtc:'2026-12-31T00:00:00.000Z',incumbent:model('old-shadow','a'),candidate:model('new-shadow','b'),cohortDefinitionSha256:'c'.repeat(64),sourceContractSha256:'d'.repeat(64)};
function fixture({bad=false,short=false,late=false}={}){
 const rows=[];
 for(let d=1;d<=(short?30:31);d++)for(let i=0;i<40;i++){
   const y=i<8?1:0;
   rows.push({key:digest(d+'|'+i),date:'2027-01-'+String(d).padStart(2,'0'),labels:Object.fromEntries(HEADS.map(k=>[k,y])),
      predictions:Object.fromEntries(HORIZONS.map(h=>[h,{incumbent:Object.fromEntries(HEADS.map(k=>[k,y?.2:.35])),candidate:Object.fromEntries(HEADS.map(k=>[k,bad?(y?.1:.6):(y?.95:.05)]))}]))});
 }
 const rowsRaw=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';
 const protocolRaw=JSON.stringify(late?{...protocol,registeredAtUtc:'2027-01-02T00:00:00.000Z'}:protocol);
 const attestationRaw=JSON.stringify({schema:protocol.schema,protocolSha256:digest(protocolRaw),rowEvidenceSha256:digest(rowsRaw),reviewedAtUtc:'2027-02-10T00:00:00.000Z',proofs:Object.fromEntries(proofKeys.map(k=>[k,true]))});
 return {protocolRaw,protocolSignature:sig(protocolRaw),attestationRaw,attestationSignature:sig(attestationRaw),rowsRaw,reviewKey};
}
test('signed full-month same-roster evidence permits review only for a strict win',()=>{
 const x=fixture(),r=evaluateBlindMonth(x);
 assert.equal(r.rosterRows,1240);assert.equal(r.assessment.pass,true);assert.equal(r.customerReady,false);
 const reportRaw=JSON.stringify(r);
 const receipt={protocolRaw:x.protocolRaw,protocolSignature:x.protocolSignature,attestationRaw:x.attestationRaw,attestationSignature:x.attestationSignature,reportRaw,reportSignature:sig(reportRaw)};
 assert.equal(verifyPromotionReceipt({receipt,reviewKey,incumbent:protocol.incumbent,candidate:protocol.candidate}).eligibleForReviewedReplacement,true);
 assert.throws(()=>verifyPromotionReceipt({receipt:{...receipt,reportRaw:reportRaw+' '},reviewKey,incumbent:protocol.incumbent,candidate:protocol.candidate}),/signature/);
});
test('loss, incomplete month, after-month freeze and tampering cannot authorize promotion',()=>{
 const x=fixture({bad:true}),r=evaluateBlindMonth(x);assert.equal(r.assessment.pass,false);
 const reportRaw=JSON.stringify(r),receipt={protocolRaw:x.protocolRaw,protocolSignature:x.protocolSignature,attestationRaw:x.attestationRaw,attestationSignature:x.attestationSignature,reportRaw,reportSignature:sig(reportRaw)};
 assert.throws(()=>verifyPromotionReceipt({receipt,reviewKey,incumbent:protocol.incumbent,candidate:protocol.candidate}),/no blind-month win/);
 assert.throws(()=>evaluateBlindMonth(fixture({short:true})),/full calendar month/);
 assert.throws(()=>evaluateBlindMonth(fixture({late:true})),/not frozen/);
 const good=fixture();assert.throws(()=>evaluateBlindMonth({...good,rowsRaw:good.rowsRaw+' '}),/evidence/);
});
