#!/usr/bin/env node
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {evaluateBlindMonth,verifyPromotionReceipt} from '../server/ml/combined/promotion-gate.mjs';
import {officialShadowBinding} from '../server/live/scoring.mjs';
const PATH='governance/PILOT_OFFICIAL_SHADOW_RELEASE.json';
const BASELINE={policy:'travnr-combined-v3.1-faa-plan',artifactSetSha256:'49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693'};
const same=(a,b)=>a?.policy===b?.policy&&a?.artifactSetSha256===b?.artifactSetSha256;
const refuse=m=>{throw Error('PILOT_OFFICIAL_RELEASE_REFUSED: '+m);};
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const [mode,...args]=process.argv.slice(2);
if(mode==='--evaluate'&&args.length===6){
 const [protocol,protocolSig,attestation,attestationSig,rows,key]=args;
 const read=p=>readFileSync(p,'utf8');
 console.log(JSON.stringify(evaluateBlindMonth({protocolRaw:read(protocol),protocolSignature:read(protocolSig).trim(),
  attestationRaw:read(attestation),attestationSignature:read(attestationSig).trim(),rowsRaw:read(rows),reviewKey:read(key)}),null,2));
}else if(mode==='--check-release'&&args.length===1){
 const [base]=args;if(!/^[a-f0-9]{40}$/.test(base))refuse('explicit comparison base SHA required');
 git('cat-file','-e',base+'^{commit}');
 const current=json(PATH);
 if(current.schema!=='travnr-official-shadow-release-v1'||current.customerReady!==false||!same(current.active,officialShadowBinding()))refuse('registry and actual loaded scorer disagree');
 const priorPath=git('ls-tree','--name-only',base,'--',PATH).trim();
 if(!priorPath){
   if(!same(current.active,BASELINE)||current.reviewKeyPem!==null||current.promotionEvidence!==null)refuse('unapproved bootstrap');
   console.log('PILOT_BLIND_MONTH_GATE_BOOTSTRAP_SHADOW_ONLY');
 }else{
   const prior=JSON.parse(git('show',base+':'+PATH));
   if(prior.schema!==current.schema||prior.customerReady!==false)refuse('invalid previous release policy');
   if(same(prior.active,current.active)){
     // A key install is an explicitly separate review, never a same-commit
     // candidate promotion. Protect this registry and CI with required review.
     if(JSON.stringify(prior.promotionEvidence)!==JSON.stringify(current.promotionEvidence))refuse('evidence changed without a candidate replacement');
     if(prior.reviewKeyPem!==current.reviewKeyPem&&prior.reviewKeyPem!==null)refuse('review key rotation requires separate governance');
     console.log('PILOT_BLIND_MONTH_GATE_UNCHANGED_SHADOW');
   }else{
     if(typeof prior.reviewKeyPem!=='string'||current.reviewKeyPem!==prior.reviewKeyPem)refuse('no previously established independent review key');
     const result=verifyPromotionReceipt({receipt:current.promotionEvidence,reviewKey:prior.reviewKeyPem,incumbent:prior.active,candidate:current.active});
     console.log('PILOT_BLIND_MONTH_GATE_REVIEWED_REPLACEMENT',JSON.stringify(result));
   }
 }
}else refuse('use --evaluate PROTOCOL SIG ATTESTATION SIG ROWS PUBLIC_KEY or --check-release BASE_SHA');
