import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {retireLockedClosedIndexEpoch,readClosedIndexRetirementReceipt} from '../server/collection/closed-epoch-retirement.mjs';
import {createP6EpochRetirementRuntime} from '../server/collection/epoch-retirement-runtime.mjs';
const keys=generateKeyPairSync('ed25519'), pem=keys.publicKey.export({type:'spki',format:'pem'}).toString();
const hash=x=>createHash('sha256').update(x).digest('hex');
const manifest='a'.repeat(64), closurePlan='b'.repeat(64), head='c'.repeat(64), now='2035-01-01T01:10:00.000Z';
const plan={manifestSha256:manifest,runDayIndex:5,headRevision:2,headSha256:head,dependencyClosureEvidenceSha256:closurePlan,accessNotAfterUtc:'2035-01-01T01:00:00.000Z',physicalNotAfterUtc:'2035-01-01T02:00:00.000Z',reviewerPublicKeyFingerprintSha256:hash(keys.publicKey.export({type:'spki',format:'der'}))};
const proof={schema:'v39.phase6.closed-index-final-closure.v1',manifestSha256:manifest,runDayIndex:5,headRevision:2,headSha256:head,dependencyClosureEvidenceSha256:closurePlan,reviewedAtUtc:'2035-01-01T01:09:30.000Z',externalDrainEvidenceSha256:'d'.repeat(64),allAffectedJobsTerminal:true,allConsumersClosed:true,packetInventorySha256:'f'.repeat(64),packetCount:3,packetAccessNotAfterUtc:'2035-01-01T01:00:00.000Z',packetPhysicalNotAfterUtc:'2035-01-01T02:30:00.000Z',packetRightsReviewSha256:'9'.repeat(64),packetEarlyRetirementApproved:true,operationId:'P6-ADVANCE-12345678-1234-1234-1234-123456789abc'};
const wire=(p=proof)=>({review:p,signatureBase64:sign(null,Buffer.from('HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v1\n'+JSON.stringify(p)),keys.privateKey).toString('base64')});
const census={packetCount:3,duePacketCount:0,retainedPacketCount:3,foreignPacketCount:0};
const consumers={sourceWindowsAfterClosure:0,targetNonterminalPre:0,unattributedNonterminalPre:0,targetQuarantinedPre:0,unattributedQuarantinedPre:0,studyOutcomeWindowsAfterClosure:0,targetSourceReservations:3,targetSourceBoundReservations:3,targetSourceUnboundReservations:0,studyOutcomeReservations:0,postDayAttributionVerifiedHere:false,externalJobDrainVerifiedHere:false};
const result={lockedExactMetadataReadVerified:true,lockedDatabaseDependencyCensusVerifiedHere:true,physicalDeletionAuthorizedHere:false,claimPreserved:true,runDayIndex:5,indexRevisions:2,observedDbClockUtc:now,physicalNotAfterUtc:plan.physicalNotAfterUtc,privatePacketCensus:census,databaseConsumerCensus:consumers};
const args={retirementWire:{review:plan},retirementPublicKeyPem:pem,retirementPins:{expectedPacketRightsReviewSha256:'9'.repeat(64)},finalClosureWire:wire()};
test('I254 unexpected owner-boundary failures expose only a fixed redacted stage',async()=>{
 const marker='do not expose private SQLSTATE or provider material',calls=[];
 const runtime=createP6EpochRetirementRuntime({verifyMetadata(){},verifyTrust(){const e=Error(marker);e.code='42501';throw e}});
 const trust={independentStudyTrustPinsApproved:true,manifestSha256:manifest,calendarSha256:'6'.repeat(64),
  releaseSha256:'7'.repeat(64),rightsSha256:'8'.repeat(64)};
 const result=await runtime.review({writerPool:{connect:async()=>({query:async sql=>calls.push(sql),release(){}})},trust,
  retirementPins:{expectedRunDayIndex:5,expectedManifestSha256:manifest,expectedCalendarSha256:trust.calendarSha256,
   expectedReleaseSha256:trust.releaseSha256,expectedRightsSha256:trust.rightsSha256},
  retirementWire:{review:{runDayIndex:5},signatureBase64:''},revisions:[]});
 assert.equal(result.status,'EPOCH_RETIREMENT_HOLD_NO_DELETE');
 assert.equal(result.failureStage,'TRUST_BINDING');
 assert.equal(result.failureClass,'DATABASE_PRIVILEGE');
 assert(!JSON.stringify(result).includes(marker));assert.deepEqual(calls,[]);
});
function db(mode='ok',outcomeRows=[],sourceRows=[]){
 const calls=[];let receipt;
 const c={query:async(sql,params)=>{calls.push({sql,params});const rows=(r)=>({rowCount:r.length,rows:r});
 if(sql.startsWith('SELECT current_database'))return rows([{db:'neondb',actor:'neondb_owner',login:'neondb_owner',ro:'off',pid:101,locked:mode!=='noFence'}]);
 if(sql.startsWith('SELECT cycle_namespace,manifest_sha256'))return rows([{cycle_namespace:2,manifest_sha256:manifest,calendar_hash:'6'.repeat(64),authorization_id:'fixture-c2',enabled:false,revoked_at_utc:null}]);
 if(sql.startsWith('SELECT enabled'))return rows([{enabled:mode==='unknownAuth'?null:['live','revokedLive','multipleAuth'].includes(mode),revoked_at_utc:mode==='revokedLive'?new Date(now):null,enabled_count:mode==='multipleAuth'?2:['live','revokedLive'].includes(mode)?1:0}]);
 if(sql.startsWith('SELECT pg_backend_pid()'))return rows([{pid:101,now:new Date(now)}]);
 if(sql.includes('AS source_ledger_row_sha256'))return rows(sourceRows);
 if(sql.includes('AS ledger_row_sha256'))return rows(outcomeRows);
 if(sql.includes('AS inventory_sha256'))return rows([{n:3,foreign_n:0,earliest:new Date(proof.packetPhysicalNotAfterUtc),inventory_sha256:mode==='inventoryDrift'?'0'.repeat(64):proof.packetInventorySha256}]);
 if(sql.startsWith('DELETE FROM phase6_private.signed_run_day_index'))return {rowCount:mode==='short'?1:2,rows:[]};
 if(sql.startsWith('DELETE FROM phase6_private.frozen_native_packet'))return {rowCount:mode==='shortPacket'?2:3,rows:[]};
 if(sql.startsWith('SELECT (SELECT count'))return rows([{revisions:mode==='remaining'?1:0,claims:mode==='claimLost'?0:1,packets:0}]);
 if(sql==='SELECT clock_timestamp() now')return rows([{now:new Date(mode==='late'?plan.physicalNotAfterUtc:now)}]);
 if(sql.startsWith('INSERT INTO')){receipt=JSON.parse(params[1]);return {rowCount:1,rows:[]};}
 throw Error('unexpected SQL '+sql);
 }};return {c,calls,get receipt(){return receipt}};
}
const deletes=d=>d.calls.filter(x=>x.sql.startsWith('DELETE'));
const inserts=d=>d.calls.filter(x=>x.sql.startsWith('INSERT'));
test('metadata-only review cannot be reused as a locked deletion census',async()=>{
 for(const r of [{...result,lockedDatabaseDependencyCensusVerifiedHere:false},(({lockedDatabaseDependencyCensusVerifiedHere,...x})=>x)(result)]){
  const d=db();await assert.rejects(retireLockedClosedIndexEpoch(d.c,args,r),/LOCKED_REVIEW_REQUIRED/);
  assert.equal(deletes(d).length,0);assert.equal(inserts(d).length,0);
 }
});
test('exact authorized closed epoch deletes index and packet rows atomically, never claims',async()=>{const d=db();const x=await retireLockedClosedIndexEpoch(d.c,args,result);assert.equal(x.writerBackendPid,101);assert.equal(x.receipt.indexRevisions,2);assert.equal(x.receipt.claimPreserved,true);assert.equal(x.receipt.packetDeletes,3);assert.equal(deletes(d).length,2);assert.match(deletes(d)[0].sql,/DELETE FROM phase6_private.signed_run_day_index_revision_v39/);assert.deepEqual(deletes(d)[0].params,[5,manifest]);assert.match(deletes(d)[1].sql,/DELETE FROM phase6_private.frozen_native_packet_v39/);assert.deepEqual(deletes(d)[1].params,[5,manifest]);assert.equal(inserts(d).length,1);assert.deepEqual(d.receipt,x.receipt);assert(!JSON.stringify(x.receipt).includes(head));});
for(const [name,change,reason] of [
 ['forged signature',a=>({...a,finalClosureWire:{...a.finalClosureWire,signatureBase64:Buffer.alloc(64).toString('base64')}}),'CLOSURE_SIGNATURE'],
 ['wrong head',a=>({...a,finalClosureWire:wire({...proof,headSha256:'e'.repeat(64)})}),'CLOSURE_SCOPE'],
 ['active job',a=>({...a,finalClosureWire:wire({...proof,allAffectedJobsTerminal:false})}),'CLOSURE_SCOPE'],
 ['no packet permission',a=>({...a,finalClosureWire:wire({...proof,packetEarlyRetirementApproved:false})}),'CLOSURE_SCOPE'],
 ['wrong packet rights',a=>({...a,retirementPins:{expectedPacketRightsReviewSha256:'0'.repeat(64)}}),'CLOSURE_SCOPE'],
 ['packet access still live',a=>({...a,finalClosureWire:wire({...proof,packetAccessNotAfterUtc:'2035-01-01T01:11:00.000Z'})}),'CLOSURE_CLOCK'],
 ['stale evidence',a=>({...a,finalClosureWire:wire({...proof,reviewedAtUtc:'2035-01-01T01:07:00.000Z'})}),'CLOSURE_CLOCK']
])test(name,async()=>{const d=db();await assert.rejects(retireLockedClosedIndexEpoch(d.c,change(args),result),new RegExp(reason));assert.equal(deletes(d).length,0);});
for(const [name,mode,r,reason] of [
 ['revoked enabled authority','revokedLive',result,'AUTHORITY_STATE_DRIFT'],
 ['multiple enabled authorities','multipleAuth',result,'AUTHORITY_STATE_DRIFT'],
 ['unknown authority state','unknownAuth',result,'AUTHORITY_STATE_DRIFT'],
 ['missing transaction fence','noFence',result,'FENCE_NOT_HELD'],
 ['packet inventory count drift','ok',{...result,privatePacketCensus:{...census,packetCount:1,retainedPacketCount:1}},'PACKET_CENSUS'],
 ['packet digest drift','inventoryDrift',result,'PACKET_INVENTORY_DRIFT'],
 ['short packet delete','shortPacket',result,'DELETE_COUNT'],
 ['unsettled reservation','ok',{...result,databaseConsumerCensus:{...consumers,targetSourceUnboundReservations:1}},'CONSUMERS_REMAIN'],
 ['unattributed POST','ok',{...result,databaseConsumerCensus:{...consumers,studyOutcomeReservations:1}},'CONSUMERS_REMAIN'],
 ['short delete','short',result,'DELETE_COUNT'],
 ['claim lost','claimLost',result,'TRANSACTION_READBACK'],
 ['deadline reached','late',result,'FINAL_CLOCK']
])test(name,async()=>{const d=db(mode);await assert.rejects(retireLockedClosedIndexEpoch(d.c,args,r),new RegExp(reason));assert.equal(inserts(d).length,0);if(['revokedLive','multipleAuth','unknownAuth','live','ok'].includes(mode))assert.equal(deletes(d).length,0);});
test('W067 exact signed closed day can retire under unchanged active study authority',async()=>{
 const d=db('live'),r=await retireLockedClosedIndexEpoch(d.c,args,result);
 assert.equal(r.receipt.claimPreserved,true);assert.equal(r.receipt.packetDeletes,3);
 assert.equal(deletes(d).length,2);assert.equal(inserts(d).length,1);
 assert(d.calls.some(x=>x.sql.includes('FOR SHARE NOWAIT')&&x.params?.[0]===manifest));
 assert(!d.calls.some(x=>/^UPDATE|^ALTER|^GRANT|^REVOKE/.test(x.sql)));
 assert(!deletes(d).some(x=>x.sql.includes('signed_run_day_epoch_claim')));
});
test('W067 active authority never bypasses unresolved target or unattributed consumers',async()=>{
 for(const field of ['sourceWindowsAfterClosure','targetNonterminalPre','unattributedNonterminalPre','targetQuarantinedPre','unattributedQuarantinedPre','studyOutcomeWindowsAfterClosure','targetSourceUnboundReservations','studyOutcomeReservations']){
  const d=db('live');
  await assert.rejects(retireLockedClosedIndexEpoch(d.c,args,{...result,databaseConsumerCensus:{...consumers,[field]:1}}),/CONSUMERS_REMAIN/);
  assert.equal(deletes(d).length,0);assert.equal(inserts(d).length,0);
 }
 for(const a of [{...args,finalClosureWire:wire({...proof,allAffectedJobsTerminal:false})},{...args,finalClosureWire:wire({...proof,packetEarlyRetirementApproved:false})},{...args,finalClosureWire:{...args.finalClosureWire,signatureBase64:Buffer.alloc(64).toString('base64')}}]){
  const d=db('live');await assert.rejects(retireLockedClosedIndexEpoch(d.c,a,result),/CLOSURE_/);assert.equal(deletes(d).length,0);
 }
});
const proofV2={...proof,schema:'v39.phase6.closed-index-final-closure.v2'};
const wireV2=p=>({review:p,signatureBase64:sign(null,Buffer.from('HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v2\n'+JSON.stringify(p)),keys.privateKey).toString('base64')});
const otherRow={ledger_row_sha256:'1'.repeat(64),reserved:true,after_closure:true,scope_ok:true};
const closedRow={ledger_row_sha256:'2'.repeat(64),reserved:false,after_closure:false,scope_ok:true};
const otherProof={ledgerRowSha256:otherRow.ledger_row_sha256,runDayIndex:6,independentDayEvidenceSha256:'3'.repeat(64)};
const closedProof={ledgerRowSha256:closedRow.ledger_row_sha256,runDayIndex:5,independentDayEvidenceSha256:'4'.repeat(64)};
const attributedResult={...result,databaseConsumerCensus:{...consumers,studyOutcomeReservations:1,studyOutcomeWindowsAfterClosure:1}};
test('W067 isolates only independently attributed other-day ledger rows under the exact existing closure fence',async()=>{
 const d=db('live',[otherRow,closedRow]);
 const x=await retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:wireV2({...proofV2,outcomeDayAttribution:[otherProof,closedProof]})},attributedResult);
 assert.equal(x.receipt.packetDeletes,3);assert.equal(deletes(d).length,2);
 const read=d.calls.find(x=>x.sql.includes('AS ledger_row_sha256'));
 assert.deepEqual(read.params,[manifest,plan.accessNotAfterUtc]);
 assert.match(read.sql,/LEFT JOIN clean.phase5_other_rest_physical_reservation_v39/);
 assert(!deletes(d).some(x=>x.sql.includes('phase5_other_rest')));
 assert(!JSON.stringify(x.receipt).includes(otherRow.ledger_row_sha256));
});
for(const [name,rows,proofs,reason] of [
 ['missing independent attribution of reserved/later-window row',[otherRow,closedRow],[closedProof],'OUTCOME_ATTRIBUTION_INCOMPLETE'],
 ['signed fingerprint absent from locked inventory',[otherRow,closedRow],[otherProof,{...closedProof,ledgerRowSha256:'6'.repeat(64)}],'OUTCOME_ATTRIBUTION_INCOMPLETE'],
 ['new reservation changed row digest',[{...otherRow,ledger_row_sha256:'5'.repeat(64)},closedRow],[otherProof,closedProof],'OUTCOME_ATTRIBUTION_INCOMPLETE'],
 ['target-day paid reservation',[otherRow,closedRow],[{...otherProof,runDayIndex:5},closedProof],'CONSUMERS_REMAIN'],
 ['duplicate row proof',[otherRow,closedRow],[otherProof,otherProof],'OUTCOME_ATTRIBUTION_SHAPE'],
 ['invalid evidence hash',[otherRow,closedRow],[{...otherProof,independentDayEvidenceSha256:''},closedProof],'OUTCOME_ATTRIBUTION_SHAPE'],
 ['inconsistent ledger scope',[{...otherRow,scope_ok:false},closedRow],[otherProof,closedProof],'OUTCOME_LEDGER_DRIFT'],
 ['inconsistent locked census',[{...otherRow,reserved:false},closedRow],[otherProof,closedProof],'OUTCOME_LEDGER_DRIFT']
])test('W067 refuses '+name,async()=>{
 const d=db('live',rows);
 await assert.rejects(retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:wireV2({...proofV2,outcomeDayAttribution:proofs})},attributedResult),new RegExp(reason));
 assert.equal(deletes(d).length,0);assert.equal(inserts(d).length,0);
});
test('S040/W067: no individual attribution for locked unreserved calls ended by access closure',async()=>{
 const d=db('live',[otherRow,closedRow]);
 const x=await retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:wireV2({...proofV2,outcomeDayAttribution:[otherProof]})},attributedResult);
 assert.equal(x.receipt.packetDeletes,3);assert.equal(deletes(d).length,2);
 assert(!deletes(d).some(q=>q.sql.includes('phase5_other_rest')));
 const onlyInert=db('live',[closedRow]);
 const v=await retireLockedClosedIndexEpoch(onlyInert.c,{...args,finalClosureWire:wireV2({...proofV2,outcomeDayAttribution:[]})},result);
 assert.equal(v.receipt.claimPreserved,true);
 for(const [row,census] of [
  [{...closedRow,reserved:true},{...attributedResult.databaseConsumerCensus,studyOutcomeReservations:2}],
  [{...closedRow,after_closure:true},{...attributedResult.databaseConsumerCensus,studyOutcomeWindowsAfterClosure:2}]
 ]){
  const held=db('live',[otherRow,row]);
  await assert.rejects(retireLockedClosedIndexEpoch(held.c,{...args,finalClosureWire:wireV2({...proofV2,outcomeDayAttribution:[otherProof]})},{...attributedResult,databaseConsumerCensus:census}),/OUTCOME_ATTRIBUTION_INCOMPLETE/);
  assert.equal(deletes(held).length,0);
 }
});
test('W067 a V2 proof cannot reuse a legacy signature or relax SOURCE/PRE dependencies',async()=>{
 const p={...proofV2,outcomeDayAttribution:[otherProof,closedProof]};
 for(const [w,r,err] of [[wire(p),attributedResult,'CLOSURE_SIGNATURE'],[wireV2(p),{...attributedResult,databaseConsumerCensus:{...attributedResult.databaseConsumerCensus,targetNonterminalPre:1}},'CONSUMERS_REMAIN']]){
  const d=db('live',[otherRow,closedRow]);
  await assert.rejects(retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:w},r),new RegExp(err));
  assert.equal(deletes(d).length,0);
 }
});
const targetPaidRow={...closedRow,reserved:true};
const terminalClosure={disposition:'DURABLE_OUTCOME_PRESERVED_CONSUMERS_CLOSED',independentTerminalEvidenceSha256:'8'.repeat(64),
 terminalConfirmedAtUtc:'2035-01-01T01:05:00.000Z',allPrivateConsumersClosed:true,noReplay:true};
const terminalResult={...attributedResult,databaseConsumerCensus:{...attributedResult.databaseConsumerCensus,studyOutcomeReservations:2}};
const targetPaidProof={...closedProof,terminalClosure};
const terminalWire=(entry=targetPaidProof,other=otherProof)=>wireV2({...proofV2,outcomeDayAttribution:[other,entry]});
for(const disposition of ['DURABLE_OUTCOME_PRESERVED_CONSUMERS_CLOSED','TERMINAL_NO_QUALIFIED_OUTCOME_NO_REPLAY'])
 test('W067 independently reviewed terminal target-day reservation: '+disposition,async()=>{
  const d=db('live',[otherRow,targetPaidRow]);
  const x=await retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:terminalWire({...targetPaidProof,terminalClosure:{...terminalClosure,disposition}})},terminalResult);
  assert.equal(x.receipt.packetDeletes,3);assert.equal(deletes(d).length,2);
  assert(!deletes(d).some(x=>x.sql.includes('phase5_other_rest')));
  assert(!JSON.stringify(x.receipt).includes(terminalClosure.independentTerminalEvidenceSha256));
  assert(!d.calls.some(x=>/^UPDATE|^ALTER|^GRANT|^REVOKE/.test(x.sql)));
 });
for(const [name,entry,other,rows,r,reason] of [
 ['unreviewed target reservation',closedProof,otherProof,[otherRow,targetPaidRow],terminalResult,'CONSUMERS_REMAIN'],
 ['unresolved disposition',{...targetPaidProof,terminalClosure:{...terminalClosure,disposition:'UNKNOWN'}},otherProof,[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['missing evidence',{...targetPaidProof,terminalClosure:{...terminalClosure,independentTerminalEvidenceSha256:''}},otherProof,[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['confirmation before access closure',{...targetPaidProof,terminalClosure:{...terminalClosure,terminalConfirmedAtUtc:'2035-01-01T00:59:59.999Z'}},otherProof,[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['confirmation after signed review',{...targetPaidProof,terminalClosure:{...terminalClosure,terminalConfirmedAtUtc:'2035-01-01T01:09:30.001Z'}},otherProof,[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['remaining consumers',{...targetPaidProof,terminalClosure:{...terminalClosure,allPrivateConsumersClosed:false}},otherProof,[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['replay not excluded',{...targetPaidProof,terminalClosure:{...terminalClosure,noReplay:false}},otherProof,[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['target window still open',targetPaidProof,otherProof,[otherRow,{...targetPaidRow,after_closure:true}],{...terminalResult,databaseConsumerCensus:{...terminalResult.databaseConsumerCensus,studyOutcomeWindowsAfterClosure:2}},'CONSUMERS_REMAIN'],
 ['unreserved target claimed terminal',targetPaidProof,otherProof,[otherRow,closedRow],attributedResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['other-day terminal attestation',targetPaidProof,{...otherProof,terminalClosure},[otherRow,targetPaidRow],terminalResult,'OUTCOME_TERMINAL_CLOSURE_SCOPE'],
 ['changed immutable ledger row',targetPaidProof,otherProof,[otherRow,{...targetPaidRow,ledger_row_sha256:'5'.repeat(64)}],terminalResult,'OUTCOME_ATTRIBUTION_INCOMPLETE']
])test('W067 terminal refusal: '+name,async()=>{
 const d=db('live',rows);
 await assert.rejects(retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:terminalWire(entry,other)},r),new RegExp(reason));
 assert.equal(deletes(d).length,0);assert.equal(inserts(d).length,0);
});
test('W067 cannot modify target terminal disposition after signing',async()=>{
 const d=db('live',[otherRow,targetPaidRow]),w=terminalWire();
 w.review={...w.review,outcomeDayAttribution:[otherProof,{...targetPaidProof,terminalClosure:{...terminalClosure,disposition:'TERMINAL_NO_QUALIFIED_OUTCOME_NO_REPLAY'}}]};
 await assert.rejects(retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:w},terminalResult),/CLOSURE_SIGNATURE/);
 assert.equal(deletes(d).length,0);
});
// Existing final-closure reviewer can attest a real failed SOURCE
// attempt without inventing an original or treating silence as terminal.
const sourceRow={source_ledger_row_sha256:hash('synthetic unbound SOURCE reservation fingerprint'),latest_relevant_utc:new Date('2035-01-01T00:59:59.000Z'),scope_ok:true};
const sourceProof={ledgerRowSha256:sourceRow.source_ledger_row_sha256,disposition:'TERMINAL_NO_QUALIFIED_SOURCE_NO_REPLAY',
 independentTerminalEvidenceSha256:'b'.repeat(64),terminalConfirmedAtUtc:'2035-01-01T01:05:00.000Z',allPrivateConsumersClosed:true,noReplay:true};
const unboundResult={...result,databaseConsumerCensus:{...consumers,targetSourceBoundReservations:2,targetSourceUnboundReservations:1}};
const sourceWire=(a=[sourceProof])=>wireV2({...proofV2,outcomeDayAttribution:[],sourceTerminalClosure:a});
test('S040/W067: terminal SOURCE failure can close its private custody without a fake original',async()=>{
 const d=db('live',[],[sourceRow]);
 const x=await retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:sourceWire()},unboundResult);
 assert.equal(x.receipt.packetDeletes,3);assert.equal(x.receipt.claimPreserved,true);
 const q=d.calls.find(x=>x.sql.includes('AS source_ledger_row_sha256'));
 assert.deepEqual(q.params,[manifest,plan.runDayIndex]);
 assert.match(q.sql,/NOT EXISTS\(SELECT 1 FROM clean\.phase5_fids_original_binding_v39/);
 assert(!JSON.stringify(x.receipt).includes(sourceProof.ledgerRowSha256));
 assert(!d.calls.some(x=>/^UPDATE|^ALTER|^GRANT|^REVOKE/.test(x.sql)));
 assert(!deletes(d).some(x=>x.sql.includes('phase5_fids')));
});
for(const [name,review,rows,r,reason] of [
 ['legacy closure',wireV2({...proofV2,outcomeDayAttribution:[]}),[sourceRow],unboundResult,'CONSUMERS_REMAIN'],
 ['missing terminal evidence',sourceWire([]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_INCOMPLETE'],
 ['new binding or missing reservation',sourceWire(),[],unboundResult,'SOURCE_TERMINAL_LEDGER_DRIFT'],
 ['changed row',sourceWire(),[{...sourceRow,source_ledger_row_sha256:'c'.repeat(64)}],unboundResult,'SOURCE_TERMINAL_CLOSURE_INCOMPLETE'],
 ['scope drift',sourceWire(),[{...sourceRow,scope_ok:false}],unboundResult,'SOURCE_TERMINAL_LEDGER_DRIFT'],
 ['unresolved reservation',sourceWire([{...sourceProof,disposition:'UNKNOWN'}]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_SCOPE'],
 ['no evidence',sourceWire([{...sourceProof,independentTerminalEvidenceSha256:''}]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_SCOPE'],
 ['confirmed before closure',sourceWire([{...sourceProof,terminalConfirmedAtUtc:'2035-01-01T00:59:59.999Z'}]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_SCOPE'],
 ['confirmed before actual reservation/window',sourceWire(),[{...sourceRow,latest_relevant_utc:new Date(sourceProof.terminalConfirmedAtUtc)}],unboundResult,'SOURCE_TERMINAL_CLOSURE_INCOMPLETE'],
 ['unresolved consumer',sourceWire([{...sourceProof,allPrivateConsumersClosed:false}]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_SCOPE'],
 ['replay allowed',sourceWire([{...sourceProof,noReplay:false}]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_SCOPE'],
 ['duplicate row',sourceWire([sourceProof,sourceProof]),[sourceRow],unboundResult,'SOURCE_TERMINAL_CLOSURE_SCOPE'],
 ['active PRE',sourceWire(),[sourceRow],{...unboundResult,databaseConsumerCensus:{...unboundResult.databaseConsumerCensus,targetNonterminalPre:1}},'CONSUMERS_REMAIN'],
 ['open SOURCE window',sourceWire(),[sourceRow],{...unboundResult,databaseConsumerCensus:{...unboundResult.databaseConsumerCensus,sourceWindowsAfterClosure:1}},'CONSUMERS_REMAIN'],
 ['inconsistent reservation count',sourceWire(),[sourceRow],{...unboundResult,databaseConsumerCensus:{...unboundResult.databaseConsumerCensus,targetSourceReservations:4}},'CONSUMERS_REMAIN']
])test('S040/W067 refuses '+name,async()=>{
 const d=db('live',[],rows);
 await assert.rejects(retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:review},r),new RegExp(reason));
 assert.equal(deletes(d).length,0);assert.equal(inserts(d).length,0);
});
test('S040/W067 signed terminal SOURCE evidence cannot be changed after signing',async()=>{
 const d=db('live',[],[sourceRow]),w=sourceWire();
 w.review.sourceTerminalClosure=[{...sourceProof,independentTerminalEvidenceSha256:'c'.repeat(64)}];
 await assert.rejects(retireLockedClosedIndexEpoch(d.c,{...args,finalClosureWire:w},unboundResult),/CLOSURE_SIGNATURE/);
 assert.equal(deletes(d).length,0);
});
function readDb(receipt,{pid=202,missing=false,claim=1,late=false}={}){const calls=[];return {calls,c:{query:async(sql,params)=>{calls.push(sql);const rows=r=>({rowCount:r.length,rows:r});if(sql.startsWith('BEGIN')||sql==='COMMIT'||sql==='ROLLBACK'||sql.startsWith('SET LOCAL'))return rows([]);if(sql.startsWith('SELECT current_database'))return rows([{db:'neondb',actor:'neondb_owner',login:'neondb_owner',pid,ro:'on'}]);if(sql.startsWith('SELECT value'))return rows(missing?[]:[{value:JSON.stringify(receipt)}]);if(sql.startsWith('SELECT (SELECT count'))return rows([{revisions:0,claims:claim,packets:0}]);if(sql==='SELECT clock_timestamp() now')return rows([{now:new Date(late?plan.physicalNotAfterUtc:now)}]);throw Error(sql);}}};}
test('separate owner read-only connection confirms commit but does not claim restricted-actor proof or backup erasure',async()=>{const w=await retireLockedClosedIndexEpoch(db().c,args,result);const r=readDb(w.receipt);const actual=await readClosedIndexRetirementReceipt(r.c,w);assert.equal(actual.committedAggregateReceiptFound,true);assert.equal(actual.independentConnectionVerified,true);assert.equal(actual.independentRestrictedActorVerified,false);assert.equal(actual.backupOrPitrVerified,false);assert.equal(actual.committedBeforePhysicalDeadlineVerified,true);assert.equal(r.calls.at(-1),'COMMIT');});
for(const [name,opts,reason] of [['same backend',{pid:101},'READER_IDENTITY'],['missing receipt',{missing:true},'RECEIPT_MISSING'],['claim gone',{claim:0},'COMMITTED_READBACK']])test(name,async()=>{const w=await retireLockedClosedIndexEpoch(db().c,args,result);const r=readDb(w.receipt,opts);await assert.rejects(readClosedIndexRetirementReceipt(r.c,w),new RegExp(reason));assert.equal(r.calls.at(-1),'ROLLBACK');});
test('late independent readback proves commit but does not certify predeadline completion',async()=>{const w=await retireLockedClosedIndexEpoch(db().c,args,result);const r=readDb(w.receipt,{late:true});const actual=await readClosedIndexRetirementReceipt(r.c,w);assert.equal(actual.committedAggregateReceiptFound,true);assert.equal(actual.committedBeforePhysicalDeadlineVerified,false);});
test('read-only retirement COMMIT with lost acknowledgement never sends a second terminal command',async()=>{
 const w=await retireLockedClosedIndexEpoch(db().c,args,result),r=readDb(w.receipt);
 const query=r.c.query;
 r.c.query=async(sql,params)=>{
  const value=await query(sql,params);
  if(sql==='COMMIT')throw Error('lost terminal acknowledgement');
  return value;
 };
 await assert.rejects(readClosedIndexRetirementReceipt(r.c,w),/lost terminal acknowledgement/);
 assert.equal(r.calls.at(-1),'COMMIT');
 assert.equal(r.calls.filter(x=>x==='ROLLBACK').length,0);
});
test('a failed readback checkout after retirement COMMIT remains unknown and forbids replay',async()=>{
 const d=db(),originalQuery=d.c.query,commands=[];
 const rows=values=>({rowCount:values.length,rows:values});
 const writer={query:async(sql,params)=>{
  commands.push(sql);
  if(sql.startsWith('BEGIN')||sql==='COMMIT'||sql==='ROLLBACK'||sql.startsWith('SET LOCAL')||sql.startsWith('LOCK TABLE'))return rows([]);
  if(sql.startsWith('SELECT current_database() AS db'))return rows([{db:'neondb',actor:'neondb_owner',login:'neondb_owner',ver:160000,ro:'off',replica:false,super:false,login_enabled:true,now:new Date(now)}]);
  if(sql.startsWith('SELECT count(*)::int AS n FROM pg_class'))return rows([{n:3}]);
  if(sql.startsWith('SELECT count(*)::int AS n FROM pg_constraint'))return rows([{n:4}]);
  if(sql.includes('pg_try_advisory_xact_lock'))return rows([{locked:true}]);
  if(sql.startsWith('SELECT manifest_sha256 FROM'))return rows([{manifest_sha256:manifest}]);
  if(sql.startsWith('SELECT EXISTS'))return rows([{stopped:false}]);
  if(sql.startsWith('SELECT run_day_index FROM'))return rows([{run_day_index:5}]);
  if(sql.startsWith('SELECT run_day_index,revision'))return rows([{review_wire_bytes:Buffer.from('{}'),review_wire_sha256:'a'.repeat(64)}]);
  if(sql.startsWith('SELECT clock_timestamp() AS now'))return rows([{now:new Date(now)}]);
  if(sql.includes('AS private_packets'))return rows([{private_packets:3,foreign_packets:0,due_packets:0,retained_packets:3}]);
  if(sql.startsWith('WITH task_scope'))return rows([{source_windows_after_closure:0,target_nonterminal_pre:0,unattributed_nonterminal_pre:0,target_quarantined_pre:0,unattributed_quarantined_pre:0,study_outcome_windows_after_closure:0,target_source_reservations:3,target_source_bound_reservations:3,target_source_unbound_reservations:0,target_source_ledger_drift:0,study_outcome_reservations:0}]);
  return originalQuery(sql,params);
 },release:discard=>assert.equal(discard,true)};
 const trust={independentStudyTrustPinsApproved:true,manifestSha256:manifest,calendarSha256:'6'.repeat(64),
  releaseSha256:'7'.repeat(64),rightsSha256:'8'.repeat(64),dayReviewerPublicKeyPem:pem,dayReviewerFingerprintSha256:'a'.repeat(64),
  expectedReaderSessionLogin:'fixture',reviewedCodeSha:'c'.repeat(40)};
 const runtime=createP6EpochRetirementRuntime({verifyMetadata:()=>({...result,minimumCleanupMarginSeconds:1}),verifyTrust:()=>trust});
 const input={...args,writerPool:{connect:async()=>writer},readerPool:{connect:async()=>{throw Error('checkout unavailable')}},
  trust,retirementWire:{review:plan,signatureBase64:''},
  retirementPins:{...args.retirementPins,expectedRunDayIndex:5,expectedManifestSha256:manifest,
   expectedCalendarSha256:trust.calendarSha256,expectedReleaseSha256:trust.releaseSha256,expectedRightsSha256:trust.rightsSha256},
  revisions:[{pins:trust,publicKeyPem:pem,wire:{review:{},signatureBase64:''}}]};
 const out=await runtime.apply(input);
 assert(commands.includes('COMMIT'),JSON.stringify(out));
 assert.equal(out.status,'EPOCH_RETIREMENT_COMMIT_OR_READBACK_UNKNOWN_NO_REPLAY');
 assert.equal(out.databaseWritesPossible,true);
 assert.equal(commands.filter(x=>x==='COMMIT').length,1);
 assert.equal(commands.filter(x=>x==='ROLLBACK').length,0);
});

test("S155 scoped retirement selects only the reviewed cycle and manifest and independently verifies the same scope",async()=>{
 const d=db(),a={...args,retirementPins:{...args.retirementPins,expectedCycleNamespace:2,expectedCalendarSha256:'6'.repeat(64)}};
 const w=await retireLockedClosedIndexEpoch(d.c,a,{...result,cycleNamespace:2});
 assert.equal(w.receipt.cycleNamespace,2);
 assert.deepEqual(deletes(d)[0].params,[5,manifest,2]);
 assert.match(deletes(d)[0].sql,/cycle_namespace=\$3/);
 assert.match(d.calls.find(x=>x.sql.includes("AS inventory_sha256")).sql,/WHERE run_day_index=\$1 AND manifest_sha256=\$2/);
 const count=d.calls.find(x=>x.sql.startsWith("SELECT (SELECT count"));
 assert.deepEqual(count.params,[5,2,manifest]);
 assert.equal((count.sql.match(/cycle_namespace=\$2/g)||[]).length,2);
 const rd=readDb(w.receipt);await readClosedIndexRetirementReceipt(rd.c,w);
 assert(rd.calls.some(x=>x.includes("cycle_namespace=$2")&&x.includes("manifest_sha256=$3")));
 const bad=db();await assert.rejects(retireLockedClosedIndexEpoch(bad.c,a,result),/CYCLE_SCOPE/);
 assert.equal(bad.calls.length,0);
});
