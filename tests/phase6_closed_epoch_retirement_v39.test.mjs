import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {retireLockedClosedIndexEpoch,readClosedIndexRetirementReceipt} from '../scripts/v39_phase6_closed_epoch_retirement_v39.mjs';
import {parseP6ClosedEpochOwnerBundle,admitP6PrivateExpiryOwnerMode} from '../scripts/v39_phase6_private_epoch_retention_owner_v39.mjs';
const keys=generateKeyPairSync('ed25519'), pem=keys.publicKey.export({type:'spki',format:'pem'}).toString();
const hash=x=>createHash('sha256').update(x).digest('hex');
const manifest='a'.repeat(64), closurePlan='b'.repeat(64), head='c'.repeat(64), now='2035-01-01T01:10:00.000Z';
const plan={manifestSha256:manifest,runDayIndex:5,headRevision:2,headSha256:head,dependencyClosureEvidenceSha256:closurePlan,accessNotAfterUtc:'2035-01-01T01:00:00.000Z',physicalNotAfterUtc:'2035-01-01T02:00:00.000Z',reviewerPublicKeyFingerprintSha256:hash(keys.publicKey.export({type:'spki',format:'der'}))};
const proof={schema:'v39.phase6.closed-index-final-closure.v1',manifestSha256:manifest,runDayIndex:5,headRevision:2,headSha256:head,dependencyClosureEvidenceSha256:closurePlan,reviewedAtUtc:'2035-01-01T01:09:30.000Z',externalDrainEvidenceSha256:'d'.repeat(64),allAffectedJobsTerminal:true,allConsumersClosed:true,packetInventorySha256:'f'.repeat(64),packetCount:3,packetAccessNotAfterUtc:'2035-01-01T01:00:00.000Z',packetPhysicalNotAfterUtc:'2035-01-01T02:30:00.000Z',packetRightsReviewSha256:'9'.repeat(64),packetEarlyRetirementApproved:true,operationId:'P6-ADVANCE-12345678-1234-1234-1234-123456789abc'};
const wire=(p=proof)=>({review:p,signatureBase64:sign(null,Buffer.from('HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v1\n'+JSON.stringify(p)),keys.privateKey).toString('base64')});
const census={packetCount:3,duePacketCount:0,retainedPacketCount:3,foreignPacketCount:0};
const consumers={sourceWindowsAfterClosure:0,targetNonterminalPre:0,unattributedNonterminalPre:0,targetQuarantinedPre:0,unattributedQuarantinedPre:0,studyOutcomeWindowsAfterClosure:0,targetSourceReservations:3,targetSourceBoundReservations:3,targetSourceUnboundReservations:0,studyOutcomeReservations:0,postDayAttributionVerifiedHere:false,externalJobDrainVerifiedHere:false};
const result={lockedExactMetadataReadVerified:true,physicalDeletionAuthorizedHere:false,claimPreserved:true,runDayIndex:5,indexRevisions:2,observedDbClockUtc:now,physicalNotAfterUtc:plan.physicalNotAfterUtc,privatePacketCensus:census,databaseConsumerCensus:consumers};
const args={retirementWire:{review:plan},retirementPublicKeyPem:pem,retirementPins:{expectedPacketRightsReviewSha256:'9'.repeat(64)},finalClosureWire:wire()};
function db(mode='ok',outcomeRows=[],sourceRows=[]){
 const calls=[];let receipt;
 const c={query:async(sql,params)=>{calls.push({sql,params});const rows=(r)=>({rowCount:r.length,rows:r});
 if(sql.startsWith('SELECT current_database'))return rows([{db:'neondb',actor:'neondb_owner',login:'neondb_owner',ro:'off',pid:101,locked:mode!=='noFence'}]);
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
test('separate read-only connection confirms aggregate receipt and actual closed index, not backup erasure',async()=>{const w=await retireLockedClosedIndexEpoch(db().c,args,result);const r=readDb(w.receipt);const actual=await readClosedIndexRetirementReceipt(r.c,w);assert.equal(actual.committedAggregateReceiptFound,true);assert.equal(actual.independentConnectionVerified,true);assert.equal(actual.backupOrPitrVerified,false);assert.equal(actual.committedBeforePhysicalDeadlineVerified,true);assert.equal(r.calls.at(-1),'COMMIT');});
for(const [name,opts,reason] of [['same backend',{pid:101},'READER_IDENTITY'],['missing receipt',{missing:true},'RECEIPT_MISSING'],['claim gone',{claim:0},'COMMITTED_READBACK']])test(name,async()=>{const w=await retireLockedClosedIndexEpoch(db().c,args,result);const r=readDb(w.receipt,opts);await assert.rejects(readClosedIndexRetirementReceipt(r.c,w),new RegExp(reason));assert.equal(r.calls.at(-1),'ROLLBACK');});
test('late independent readback proves commit but does not certify predeadline completion',async()=>{const w=await retireLockedClosedIndexEpoch(db().c,args,result);const r=readDb(w.receipt,{late:true});const actual=await readClosedIndexRetirementReceipt(r.c,w);assert.equal(actual.committedAggregateReceiptFound,true);assert.equal(actual.committedBeforePhysicalDeadlineVerified,false);});

const bundleReview={revisions:[{pins:{},publicKeyPem:pem,wire:{review:{},signatureBase64:'synthetic'}},{pins:{},publicKeyPem:pem,wire:{review:{},signatureBase64:'synthetic'}}],retirementWire:{review:plan,signatureBase64:'synthetic'},retirementPublicKeyPem:pem,retirementPins:{independentProspectiveRetirementReviewApproved:true,expectedPacketRightsReviewSha256:'9'.repeat(64)}};
const packed=x=>Buffer.from(JSON.stringify(x));
const parse=(x,mode='closed-review')=>{const b=packed(x);return parseP6ClosedEpochOwnerBundle(b,hash(b),mode);};
test('owner ingress preserves exact externally pinned review and final closure without granting authority',()=>{
 assert.deepEqual(parse(bundleReview),bundleReview);
 const apply={...bundleReview,finalClosureWire:wire()};
 assert.deepEqual(parse(apply,'closed-apply'),apply);
});
test('owner ingress rejects changed or self-selected bundle digest',()=>{
 const b=packed(bundleReview);
 assert.throws(()=>parseP6ClosedEpochOwnerBundle(b,'0'.repeat(64),'closed-review'),/BUNDLE_DIGEST/);
 assert.throws(()=>parseP6ClosedEpochOwnerBundle(b,undefined,'closed-review'),/BUNDLE_DIGEST/);
 assert.throws(()=>parseP6ClosedEpochOwnerBundle(b,hash(b),'apply'),/BUNDLE_DIGEST/);
});
for(const [name,value,mode] of [
 ['extra raw field',{...bundleReview,indexBytes:'raw'},'closed-review'],
 ['revision payload',{...bundleReview,revisions:[{...bundleReview.revisions[0],indexBytes:'raw'},bundleReview.revisions[1]]},'closed-review'],
 ['incomplete chain',{...bundleReview,revisions:bundleReview.revisions.slice(0,1)},'closed-review'],
 ['private key',{...bundleReview,retirementPublicKeyPem:keys.privateKey.export({format:'pem',type:'pkcs8'}).toString()},'closed-review'],
 ['no final closure',bundleReview,'closed-apply'],
 ['final closure in review',{...bundleReview,finalClosureWire:wire()},'closed-review'],
 ['missing independent packet rights',{...bundleReview,retirementPins:{independentProspectiveRetirementReviewApproved:true},finalClosureWire:wire()},'closed-apply'],
 ['no independent reviewed plan',{...bundleReview,retirementPins:{...bundleReview.retirementPins,independentProspectiveRetirementReviewApproved:false}},'closed-review']
])test('owner bundle refusal: '+name,()=>assert.throws(()=>parse(value,mode),/BUNDLE_SHAPE/));

// S040/W067: local collection flags do not prove closed-day consumer
// closure. Only the existing narrow signed modes may be independent of them.
test('exact closed-day owner ingress is independent of unrelated local collection flags',()=>{
 const base={DATABASE_URL:'postgresql://example.invalid/neondb'};
 for(const mode of ['closed-review','closed-apply']){
  assert.deepEqual(admitP6PrivateExpiryOwnerMode(base,mode,3),{closed:true});
  assert.deepEqual(admitP6PrivateExpiryOwnerMode({...base,ADB_AUTO_COLLECT:'1',V39_PHASE6_PROCESS_ARMED:'1',V39_PHASE6_OWNER_APPROVED:'1'},mode,3),{closed:true});
 }
 for(const mode of ['inventory','apply']){
  assert.throws(()=>admitP6PrivateExpiryOwnerMode(base,mode,3),/STOP_OWNER_ONLY/);
  assert.deepEqual(admitP6PrivateExpiryOwnerMode({...base,ADB_AUTO_COLLECT:'0',V39_PHASE6_PROCESS_ARMED:'0',V39_PHASE6_OWNER_APPROVED:'0'},mode,3),{closed:false});
 }
 for(const mode of ['closed-review','closed-apply'])for(const overrides of [
  {DATABASE_URL:''},{GITHUB_ACTIONS:'true'},{AERODATABOX_API_KEY:'dummy'},{RAPIDAPI_KEY:'dummy'},
  {AERODATABOX_WEBHOOK_SECRET:'dummy'},{NODE_TLS_REJECT_UNAUTHORIZED:'0'}
 ])assert.throws(()=>admitP6PrivateExpiryOwnerMode({...base,...overrides},mode,3),/STOP_OWNER_ONLY/);
 assert.throws(()=>admitP6PrivateExpiryOwnerMode(base,'other',3),/STOP_OWNER_ONLY/);
 assert.throws(()=>admitP6PrivateExpiryOwnerMode(base,'closed-apply',4),/STOP_OWNER_ONLY/);
});
