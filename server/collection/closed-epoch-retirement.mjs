/** Staged W067: exact coupled packet/index retirement after independently
 * reviewed closure, using the existing owner transaction/fence. No CLI,
 * grant, new scheduler, provider access or live commissioning.
 * The caller must have authenticated the full signed retirement plan and
 * actual locked metadata. A final signature attests reviewed external
 * drain; this module does not itself inspect external workflow history.
 */
import {closedEpochScope,queryClosedEpoch,readLockedClosedEpochAuthority} from './closed-epoch-scope.mjs';
import {createHash,createPublicKey,verify} from 'node:crypto';
const P='phase6_private.frozen_native_packet_v39',I='phase6_private.signed_run_day_index_revision_v39',C='phase6_private.signed_run_day_epoch_claim_v39';
const consumers=['clean.phase5_fids_allowed_query_v39','clean.phase5_fids_original_binding_v39','clean.phase5_fids_physical_attempt_v39','clean.phase5_cd_pre_task_v39','clean.phase5_other_rest_reviewed_call_v39','clean.phase5_other_rest_physical_reservation_v39'];
const HOLD=x=>{throw Error('HOLD_P6_PRIVATE_ADVANCE_'+x);};
const SHA=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const RUN=x=>typeof x==='string'&&/^P6-ADVANCE-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const N=x=>Number.isSafeInteger(x)&&x>=0;
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===k.slice().sort().join('|');
const ISO=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const instant=x=>{const d=new Date(x);if(!Number.isFinite(d.getTime()))HOLD('DB_CLOCK');return d.toISOString();};
const row=(x,reason)=>{if(x?.rowCount!==1||!Array.isArray(x.rows)||x.rows.length!==1)HOLD(reason);return x.rows[0];};
const h=x=>createHash('sha256').update(x).digest('hex');
const prefix='phase6_advance_epoch_retirement:';
const DOMAIN='HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v1\n';
const fields=['schema','manifestSha256','runDayIndex','headRevision','headSha256','dependencyClosureEvidenceSha256','reviewedAtUtc','externalDrainEvidenceSha256','allAffectedJobsTerminal','allConsumersClosed','packetInventorySha256','packetCount','packetAccessNotAfterUtc','packetPhysicalNotAfterUtc','packetRightsReviewSha256','packetEarlyRetirementApproved','operationId'];
const ATTRIBUTED_SCHEMA='v39.phase6.closed-index-final-closure.v2';
const ATTRIBUTED_DOMAIN='HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v2\n';
const attributionFields=['ledgerRowSha256','runDayIndex','independentDayEvidenceSha256'];
const terminalFields=['disposition','independentTerminalEvidenceSha256','terminalConfirmedAtUtc','allPrivateConsumersClosed','noReplay'];
const terminalDispositions=new Set(['DURABLE_OUTCOME_PRESERVED_CONSUMERS_CLOSED','TERMINAL_NO_QUALIFIED_OUTCOME_NO_REPLAY']);
const attributed=r=>r?.schema===ATTRIBUTED_SCHEMA;
// Extend the existing signed final-closure wire, not the deletion
// authority. Older v1/v2 signatures and zero-unbound behavior remain exact.
const hasSourceClosure=r=>attributed(r)&&Object.hasOwn(r,'sourceTerminalClosure');
const sourceTerminalFields=['ledgerRowSha256',...terminalFields];
// No inference from UTC charge dates, source packet age or request geometry.
// The existing independent final closure signer must review the exact
// immutable ledger row and authentic day-binding evidence for every entry.
function verifyAttributionShape(r){
 if(!Array.isArray(r.outcomeDayAttribution)||r.outcomeDayAttribution.length>25000||
  r.outcomeDayAttribution.some(x=>!keys(x,Object.hasOwn(x??{},'terminalClosure')?[...attributionFields,'terminalClosure']:attributionFields)||
    !SHA(x.ledgerRowSha256)||!SHA(x.independentDayEvidenceSha256)||
    !Number.isInteger(x.runDayIndex)||x.runDayIndex<1||x.runDayIndex>31)||
  new Set(r.outcomeDayAttribution.map(x=>x.ledgerRowSha256)).size!==r.outcomeDayAttribution.length)HOLD('OUTCOME_ATTRIBUTION_SHAPE');
}
function verifyClosure(args,now){
 const p=args?.retirementWire?.review,w=args?.finalClosureWire,r=w?.review;
 if(!p||!keys(w,['review','signatureBase64'])||!keys(r,attributed(r)?[...fields,'outcomeDayAttribution',...(hasSourceClosure(r)?['sourceTerminalClosure']:[])]:fields)||
 (!attributed(r)&&r.schema!=='v39.phase6.closed-index-final-closure.v1')||
 !['manifestSha256','headSha256','dependencyClosureEvidenceSha256','externalDrainEvidenceSha256','packetInventorySha256','packetRightsReviewSha256'].every(k=>SHA(r[k]))||
 !['manifestSha256','runDayIndex','headRevision','headSha256','dependencyClosureEvidenceSha256'].every(k=>r[k]===p[k])||
 !Number.isInteger(r.runDayIndex)||r.runDayIndex<1||r.runDayIndex>31||!Number.isInteger(r.headRevision)||r.headRevision<1||r.headRevision>1024||
 !RUN(r.operationId)||r.allAffectedJobsTerminal!==true||r.allConsumersClosed!==true||r.packetEarlyRetirementApproved!==true||
 !Number.isInteger(r.packetCount)||r.packetCount<1||r.packetCount>25000||r.packetRightsReviewSha256!==args.retirementPins?.expectedPacketRightsReviewSha256)HOLD('CLOSURE_SCOPE');
 if(![now,r.reviewedAtUtc,p.accessNotAfterUtc,p.physicalNotAfterUtc,r.packetAccessNotAfterUtc,r.packetPhysicalNotAfterUtc].every(ISO)||
 r.reviewedAtUtc<p.accessNotAfterUtc||r.reviewedAtUtc<r.packetAccessNotAfterUtc||r.reviewedAtUtc>now||now>=p.physicalNotAfterUtc||now>=r.packetPhysicalNotAfterUtc||
 r.packetAccessNotAfterUtc>=r.packetPhysicalNotAfterUtc||Date.parse(now)-Date.parse(r.reviewedAtUtc)>120000)HOLD('CLOSURE_CLOCK');
 try{
  const key=createPublicKey(args.retirementPublicKeyPem),sig=Buffer.from(w.signatureBase64,'base64');
  if(key.asymmetricKeyType!=='ed25519'||h(key.export({type:'spki',format:'der'}))!==p.reviewerPublicKeyFingerprintSha256||sig.length!==64||sig.toString('base64')!==w.signatureBase64||!verify(null,Buffer.from((attributed(r)?ATTRIBUTED_DOMAIN:DOMAIN)+JSON.stringify(r)),key,sig))HOLD('CLOSURE_SIGNATURE');
 }catch{HOLD('CLOSURE_SIGNATURE');}
 if(attributed(r)){
  verifyAttributionShape(r);
  for(const entry of r.outcomeDayAttribution){
   if(!Object.hasOwn(entry,'terminalClosure'))continue;
   const t=entry.terminalClosure;
   // Confirmation is a review of genuine terminal evidence, not a new
   // observation of expired source data. The independent signer must bind
   // the exact immutable ledger row and independently reviewed outcome
   // evidence. An unsuccessful outcome may be terminal without being a
   // scientific success. No self-authorized replay or inferred settlement.
   if(entry.runDayIndex!==p.runDayIndex||!keys(t,terminalFields)||!terminalDispositions.has(t.disposition)||
      !SHA(t.independentTerminalEvidenceSha256)||!ISO(t.terminalConfirmedAtUtc)||
      t.terminalConfirmedAtUtc<p.accessNotAfterUtc||t.terminalConfirmedAtUtc>r.reviewedAtUtc||
      t.allPrivateConsumersClosed!==true||t.noReplay!==true)HOLD('OUTCOME_TERMINAL_CLOSURE_SCOPE');
  }
 }
 if(hasSourceClosure(r)){
  const a=r.sourceTerminalClosure;
  if(!Array.isArray(a)||a.length>25000||a.some(t=>!keys(t,sourceTerminalFields)||
    !SHA(t.ledgerRowSha256)||t.disposition!=='TERMINAL_NO_QUALIFIED_SOURCE_NO_REPLAY'||
    !SHA(t.independentTerminalEvidenceSha256)||!ISO(t.terminalConfirmedAtUtc)||
    t.terminalConfirmedAtUtc<p.accessNotAfterUtc||t.terminalConfirmedAtUtc>r.reviewedAtUtc||
    t.allPrivateConsumersClosed!==true||t.noReplay!==true)||
    new Set(a.map(t=>t.ledgerRowSha256)).size!==a.length)HOLD('SOURCE_TERMINAL_CLOSURE_SCOPE');
 }
 return r;
}
function verifyCensus(result,plan,packetCount,hasAttribution,hasTerminalSource){
 if(result?.lockedExactMetadataReadVerified!==true||result.lockedDatabaseDependencyCensusVerifiedHere!==true||
    result.physicalDeletionAuthorizedHere!==false||result.claimPreserved!==true||result.runDayIndex!==plan?.runDayIndex||
    result.indexRevisions!==plan.headRevision||result.physicalNotAfterUtc!==plan.physicalNotAfterUtc||!ISO(result.observedDbClockUtc))
  HOLD('LOCKED_REVIEW_REQUIRED');
 const p=result.privatePacketCensus;
 if(!keys(p,['packetCount','duePacketCount','retainedPacketCount','foreignPacketCount'])||p.packetCount!==packetCount||p.retainedPacketCount!==packetCount||p.duePacketCount!==0||p.foreignPacketCount!==0)HOLD('PACKET_CENSUS');
 const c=result.databaseConsumerCensus;
 const zero=['sourceWindowsAfterClosure','targetNonterminalPre','unattributedNonterminalPre','targetQuarantinedPre','unattributedQuarantinedPre'];
 if(!hasTerminalSource)zero.push('targetSourceUnboundReservations');
 if(!hasAttribution)zero.push('studyOutcomeWindowsAfterClosure','studyOutcomeReservations');
 // V2 merely defers OUTCOME classification to an exact signed ledger
 // reconciliation under the same locks. It never relaxes the other counts.
 if(!c||zero.some(k=>c[k]!==0)||!N(c.studyOutcomeWindowsAfterClosure)||!N(c.studyOutcomeReservations)||
   !N(c.targetSourceReservations)||!N(c.targetSourceBoundReservations)||!N(c.targetSourceUnboundReservations)||
   c.targetSourceBoundReservations+c.targetSourceUnboundReservations!==c.targetSourceReservations)HOLD('CONSUMERS_REMAIN');
}
// Row fingerprint binds the immutable call AND its reservation, if any.
// The signed attribution cannot be reused after a new reservation or call.
// No source bytes, request identity or flight linkage returned by SQL.
// Use UTC to make timestamps independent of the session timezone.
const outcomeLedgerSql="SELECT encode(sha256(convert_to(jsonb_build_array("+
 "c.request_sha256,c.manifest_sha256,c.rest_category,c.source_query_digest,c.github_run_id,c.rights_review_sha256,c.provider_price_sha256,c.reviewed_request_context_sha256,c.reviewed_category_budget_sha256,c.api_units_per_get,"+
 "c.planned_charge_day_utc::text,to_char(c.earliest_dispatch_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(c.hard_latest_dispatch_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(c.created_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),"+
 "r.reservation_sha256,r.manifest_sha256,r.rest_category,r.github_run_id,r.rights_review_sha256,r.provider_price_sha256,r.approved_api_units,r.previous_reserved_units,r.charged_utc_date::text,to_char(r.reserved_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),r.reserved_txid)::text,'UTF8')),'hex') AS ledger_row_sha256,"+
 "(r.reservation_sha256 IS NOT NULL) AS reserved,(c.hard_latest_dispatch_utc>$2::timestamptz) AS after_closure,"+
 "(c.manifest_sha256=$1 AND c.rest_category='OUTCOME_REST_UNIT_BUDGET' AND c.source_query_digest IS NULL AND (r.reservation_sha256 IS NULL OR (r.manifest_sha256=c.manifest_sha256 AND r.rest_category=c.rest_category AND r.github_run_id=c.github_run_id AND r.rights_review_sha256=c.rights_review_sha256 AND r.provider_price_sha256=c.provider_price_sha256 AND r.approved_api_units=c.api_units_per_get AND r.charged_utc_date=c.planned_charge_day_utc AND r.reserved_at_utc>=c.earliest_dispatch_utc AND r.reserved_at_utc<=c.hard_latest_dispatch_utc))) AS scope_ok "+
 "FROM clean.phase5_other_rest_reviewed_call_v39 c LEFT JOIN clean.phase5_other_rest_physical_reservation_v39 r ON r.request_sha256=c.request_sha256 "+
 "WHERE (c.manifest_sha256=$1 AND c.rest_category='OUTCOME_REST_UNIT_BUDGET') OR (r.manifest_sha256=$1 AND r.rest_category='OUTCOME_REST_UNIT_BUDGET') ORDER BY ledger_row_sha256 LIMIT 25001";
export async function readLockedP6OutcomeRetirementInventory(c,plan,census){
 const q=await c.query(outcomeLedgerSql,[plan.manifestSha256,plan.accessNotAfterUtc]);
 if(!Array.isArray(q.rows)||q.rowCount!==q.rows.length||q.rows.length>25000||
    q.rows.some(x=>!keys(x,['ledger_row_sha256','reserved','after_closure','scope_ok'])||!SHA(x.ledger_row_sha256)||typeof x.reserved!=='boolean'||typeof x.after_closure!=='boolean'||x.scope_ok!==true)||
    new Set(q.rows.map(x=>x.ledger_row_sha256)).size!==q.rows.length||
    q.rows.filter(x=>x.reserved).length!==census.studyOutcomeReservations||
    q.rows.filter(x=>x.after_closure).length!==census.studyOutcomeWindowsAfterClosure)HOLD('OUTCOME_LEDGER_DRIFT');
 return q.rows.map(x=>Object.freeze({ledgerRowSha256:x.ledger_row_sha256,reserved:x.reserved,afterClosure:x.after_closure}));
}
async function verifyLockedOutcomeAttribution(c,plan,result,final){
 const rows=await readLockedP6OutcomeRetirementInventory(c,plan,result.databaseConsumerCensus);
 const reviewed=new Map(final.outcomeDayAttribution.map(x=>[x.ledgerRowSha256,x]));
 const locked=new Map(rows.map(x=>[x.ledgerRowSha256,x]));
 // The complete locked census remains mandatory. Only a never-reserved
 // call whose exact dispatch window ended no later than the target's
 // access closure needs no day attribution: it cannot create a later
 // authorized physical reservation. This is the same inert population
 // allowed by the legacy zero-reservation/zero-after-closure path.
 // Older full signed rosters remain accepted. Every supplied fingerprint
 // must still be present, even if it describes an inert call.
 if([...reviewed.keys()].some(k=>!locked.has(k))||
    rows.some(x=>(x.reserved||x.afterClosure)&&!reviewed.has(x.ledgerRowSha256)))
  HOLD('OUTCOME_ATTRIBUTION_INCOMPLETE');
 // Other days are independent; target-day open windows remain a hard
 // block. A target reservation can close only with an exact signed
 // per-row terminal attestation; elapsed time alone never suffices.
 // The external drain, source/PRE consumers, locks and deadlines are
 // unchanged. No row is removed from the immutable request ledger.
 for(const x of rows){
  const entry=reviewed.get(x.ledgerRowSha256);
  if(!entry)continue; // locked, unreserved, ended by access closure only
  if(!x.reserved&&Object.hasOwn(entry,'terminalClosure'))HOLD('OUTCOME_TERMINAL_CLOSURE_SCOPE');
  if(entry.runDayIndex!==plan.runDayIndex)continue;
  if(x.afterClosure)HOLD('CONSUMERS_REMAIN');
  if(x.reserved&&!entry.terminalClosure)HOLD('CONSUMERS_REMAIN');
 }
}
// Exact immutable reservation plus its authorized query. The existing
// consumer locks fence a late original binding or a concurrent reservation.
// Explicit UTC formatting keeps fingerprints stable between owner sessions.
// Never infer HTTP outcome from an absent original; the independent signer
// must attest actual terminal evidence for each exact missing binding.
const sourceLedgerSql="SELECT encode(sha256(convert_to(jsonb_build_array("+
 "q.query_digest,q.manifest_sha256,q.run_day_index,q.query_key,q.slot_id,q.horizon,q.airport_icao,q.early_draw_sha256,q.reviewed_release_sha256,q.rights_review_sha256,q.provider_contract_sha256,q.github_run_id,"+
 "to_char(q.service_window_start_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(q.service_window_end_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),q.from_local,q.to_local,q.airport_iana_timezone,q.provider_api_version,q.fids_protocol_version,"+
 "to_char(q.planned_dispatch_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),q.planned_charge_utc_date::text,to_char(q.hard_latest_dispatch_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(q.prediction_cutoff_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),q.api_units_per_attempt,q.max_physical_attempts,q.last_reserved_attempt,q.state,to_char(q.created_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),"+
 "a.reservation_sha256,a.query_digest,a.manifest_sha256,a.github_run_id,a.physical_attempt_number,a.charged_reserved_units,to_char(a.committed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(a.observed_selected_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),a.charged_utc_date::text)::text,'UTF8')),'hex') AS source_ledger_row_sha256,"+
 "GREATEST(q.hard_latest_dispatch_utc,a.committed_at_utc) AS latest_relevant_utc,"+
 "(q.last_reserved_attempt=1 AND a.manifest_sha256=q.manifest_sha256 AND a.github_run_id=q.github_run_id AND a.physical_attempt_number=1 AND a.charged_reserved_units=q.api_units_per_attempt AND a.charged_utc_date=q.planned_charge_utc_date) AS scope_ok "+
 "FROM clean.phase5_fids_allowed_query_v39 q JOIN clean.phase5_fids_physical_attempt_v39 a ON a.query_digest=q.query_digest "+
 "WHERE q.manifest_sha256=$1 AND q.run_day_index=$2 AND NOT EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.reservation_sha256=a.reservation_sha256) ORDER BY source_ledger_row_sha256 LIMIT 25001";
export async function readLockedP6SourceTerminalInventory(c,plan,census){
 const q=await c.query(sourceLedgerSql,[plan.manifestSha256,plan.runDayIndex]);
 if(!Array.isArray(q.rows)||q.rowCount!==q.rows.length||q.rows.length>25000||
    q.rows.length!==census.targetSourceUnboundReservations||
    q.rows.some(x=>!keys(x,['source_ledger_row_sha256','latest_relevant_utc','scope_ok'])||!SHA(x.source_ledger_row_sha256)||
     !x.latest_relevant_utc||x.scope_ok!==true)||
    new Set(q.rows.map(x=>x.source_ledger_row_sha256)).size!==q.rows.length)HOLD('SOURCE_TERMINAL_LEDGER_DRIFT');
 return q.rows.map(x=>Object.freeze({ledgerRowSha256:x.source_ledger_row_sha256,latestRelevantUtc:instant(x.latest_relevant_utc)}));
}
async function verifyLockedSourceTerminalClosure(c,plan,result,final){
 const rows=await readLockedP6SourceTerminalInventory(c,plan,result.databaseConsumerCensus);
 const reviewed=new Map(final.sourceTerminalClosure.map(t=>[t.ledgerRowSha256,t]));
 if(reviewed.size!==rows.length||rows.some(x=>{
  const t=reviewed.get(x.ledgerRowSha256);
  return !t||t.terminalConfirmedAtUtc<=x.latestRelevantUtc;
 }))HOLD('SOURCE_TERMINAL_CLOSURE_INCOMPLETE');
}
// Canonical PostgreSQL inventory digest; only aggregate metadata leaves SQL.
// The independent reviewer must use the exact same projection, including
// every packet's immutable rights, content hash and original lifetime.
const inventorySql="SELECT count(*)::int n,count(*) FILTER (WHERE manifest_sha256<>$2)::int foreign_n,min(retention_not_after_utc) earliest,"+
 "encode(sha256(convert_to(COALESCE(jsonb_agg(jsonb_build_array(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,"+
 "to_char(externally_reviewed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(retention_not_after_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(committed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US')) ORDER BY logical_path COLLATE \"C\"),'[]'::jsonb)::text,'UTF8')),'hex') AS inventory_sha256 FROM "+P+" WHERE run_day_index=$1";
const countsSql='SELECT (SELECT count(*)::int FROM '+I+' WHERE run_day_index=$1) revisions,(SELECT count(*)::int FROM '+C+' WHERE run_day_index=$1) claims,(SELECT count(*)::int FROM '+P+' WHERE run_day_index=$1) packets';
function closedCounts(v,reason){if(!keys(v,['revisions','claims','packets'])||v.revisions!==0||v.claims!==1||v.packets!==0)HOLD(reason);}
const locksSql="SELECT current_database() db,current_user actor,session_user login,current_setting('transaction_read_only') ro,pg_backend_pid() pid,"+
 "(SELECT count(DISTINCT relation)=3 FROM pg_locks WHERE pid=pg_backend_pid() AND granted AND mode='ShareRowExclusiveLock' AND relation=ANY(ARRAY[to_regclass($1),to_regclass($2),to_regclass($3)])) AND "+
 "(SELECT count(DISTINCT relation)=6 FROM pg_locks WHERE pid=pg_backend_pid() AND granted AND mode='ShareLock' AND relation=ANY(ARRAY[to_regclass($4),to_regclass($5),to_regclass($6),to_regclass($7),to_regclass($8),to_regclass($9)])) AND "+
 "EXISTS(SELECT 1 FROM pg_locks WHERE pid=pg_backend_pid() AND granted AND locktype='advisory' AND classid=390015 AND objid=104 AND objsubid=2 AND mode='ShareLock') AND "+
 "EXISTS(SELECT 1 FROM pg_locks WHERE pid=pg_backend_pid() AND granted AND locktype='advisory' AND classid=390015 AND objid=106 AND objsubid=2 AND mode='ExclusiveLock') AS locked";
/** In-transaction operation; the existing owner orchestrator owns rollback,
 * COMMIT acknowledgement and uncertain-client quarantine. No receipt is
 * evidence of a commit until a distinct read-only session reads it back. */
export async function retireLockedClosedIndexEpoch(c,args,result,onStage=()=>{}){
 const plan=args?.retirementWire?.review;
 const proposedClosure=args?.finalClosureWire?.review;
 const scope=closedEpochScope(args.retirementPins?.expectedCycleNamespace,plan?.manifestSha256);
 if(result?.cycleNamespace!==scope?.cycleNamespace)HOLD('CYCLE_SCOPE');
 verifyCensus(result,plan,proposedClosure?.packetCount,attributed(proposedClosure),hasSourceClosure(proposedClosure));
 const fence=row(await c.query(locksSql,[P,I,C,...consumers]),'FENCE_NOT_HELD');
 if(fence.db!=='neondb'||fence.actor!=='neondb_owner'||fence.login!==fence.actor||fence.ro!=='off'||!Number.isSafeInteger(fence.pid)||fence.pid<=0||fence.locked!==true)HOLD('FENCE_NOT_HELD');
 // The exact closed DAY, not the whole active study, is the retirement
 // scope. The caller holds all existing consumer and private-inventory
 // locks plus the STOP and expiry fences. verifyCensus above still refuses
 // any target/nonattributed dependency, and the independent final closure
 // and exact inventory are checked below before DELETE. Preserve the
 // singleton authorization row unchanged and never reopen the day claim.
 const auth=scope?await readLockedClosedEpochAuthority(c,scope,args.retirementPins.expectedCalendarSha256):row(await c.query('SELECT enabled,revoked_at_utc,(SELECT count(*)::int FROM clean.adb_phase6_authorization WHERE enabled) AS enabled_count FROM clean.adb_phase6_authorization WHERE singleton_key AND manifest_sha256=$1 FOR SHARE NOWAIT',[plan.manifestSha256]),'AUTHORITY_STATE_DRIFT');
 if(typeof auth.enabled!=='boolean'||auth.enabled_count!==Number(auth.enabled)||
    (auth.enabled&&auth.revoked_at_utc!==null))HOLD('AUTHORITY_STATE_DRIFT');
 const clock=row(await c.query('SELECT pg_backend_pid() pid,clock_timestamp() now'),'DB_CLOCK');
 const now=instant(clock.now);
 if(clock.pid!==fence.pid||now<result.observedDbClockUtc)HOLD('DB_CLOCK');
 const final=verifyClosure(args,now);
 if(attributed(final))await verifyLockedOutcomeAttribution(c,plan,result,final);
 if(hasSourceClosure(final))await verifyLockedSourceTerminalClosure(c,plan,result,final);
 const inventory=row(await queryClosedEpoch(c,inventorySql,[plan.runDayIndex,plan.manifestSha256],scope,'packet'),'PACKET_INVENTORY_DRIFT');
 if(inventory.n!==final.packetCount||inventory.foreign_n!==0||inventory.inventory_sha256!==final.packetInventorySha256||instant(inventory.earliest)!==final.packetPhysicalNotAfterUtc)HOLD('PACKET_INVENTORY_DRIFT');
 const physicalMax=plan.physicalNotAfterUtc<final.packetPhysicalNotAfterUtc?plan.physicalNotAfterUtc:final.packetPhysicalNotAfterUtc;
 onStage('RETIREMENT_INDEX_DELETE');
 const deleted=await queryClosedEpoch(c,'DELETE FROM '+I+' WHERE run_day_index=$1 AND manifest_sha256=$2',[plan.runDayIndex,plan.manifestSha256],scope,'indexDelete');
 if(deleted.rowCount!==plan.headRevision)HOLD('DELETE_COUNT');
 onStage('RETIREMENT_PACKET_DELETE');
 const packets=await c.query('DELETE FROM '+P+' WHERE run_day_index=$1 AND manifest_sha256=$2',[plan.runDayIndex,plan.manifestSha256]);
 if(packets.rowCount!==final.packetCount)HOLD('DELETE_COUNT');
 onStage('RETIREMENT_COUNTS_READBACK');
 closedCounts(row(await queryClosedEpoch(c,countsSql,[plan.runDayIndex],scope,'counts'),'TRANSACTION_READBACK'),'TRANSACTION_READBACK');
 const at=instant(row(await c.query('SELECT clock_timestamp() now'),'FINAL_CLOCK').now);
 if(at<now||at>=physicalMax||Date.parse(at)-Date.parse(final.reviewedAtUtc)>120000)HOLD('FINAL_CLOCK');
 const receipt={schema:'v39.phase6.closed-index-retirement-aggregate.v1',runId:final.operationId,manifestSha256:plan.manifestSha256,runDayIndex:plan.runDayIndex,...(scope?{cycleNamespace:scope.cycleNamespace}:{}),indexRevisions:plan.headRevision,observedAtUtc:at,physicalNotAfterUtc:physicalMax,claimPreserved:true,packetDeletes:final.packetCount,providerCalls:0,backupOrPitrVerified:false,phase6PaidGo:false};
 onStage('RETIREMENT_RECEIPT_INSERT');
 const ins=await c.query('INSERT INTO clean.adb_collection_meta(key,value) VALUES($1,$2)',[prefix+receipt.runId,JSON.stringify(receipt)]);
 if(ins.rowCount!==1)HOLD('RECEIPT_INSERT');
 const end=instant(row(await c.query('SELECT clock_timestamp() now'),'FINAL_CLOCK').now);
 if(end<at||end>=physicalMax||Date.parse(end)-Date.parse(final.reviewedAtUtc)>120000)HOLD('FINAL_CLOCK');
 return {receipt,writerBackendPid:fence.pid};
}
/** Separate DB connection, not an assertion of a distinct restricted actor.
 * Existing owner credentials only. No source bytes or identity exported. */
export async function readClosedIndexRetirementReceipt(reader,expected){
 const r=expected?.receipt,pid=expected?.writerBackendPid;
 if(!r||!RUN(r.runId)||!SHA(r.manifestSha256)||!Number.isInteger(r.runDayIndex)||r.runDayIndex<1||r.runDayIndex>31||!Number.isInteger(pid)||pid<=0||r.schema!=='v39.phase6.closed-index-retirement-aggregate.v1')HOLD('RECEIPT_SCOPE');
 const scope=closedEpochScope(r.cycleNamespace,r.manifestSha256);
 let begun=false,terminalAttempted=false;
 try{
  begun=true;await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await reader.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='3000ms'");
  const id=row(await reader.query("SELECT current_database() db,current_user actor,session_user login,pg_backend_pid() pid,current_setting('transaction_read_only') ro"),'READER_IDENTITY');
  if(id.db!=='neondb'||id.actor!=='neondb_owner'||id.login!==id.actor||id.ro!=='on'||!Number.isInteger(id.pid)||id.pid<=0||id.pid===pid)HOLD('READER_IDENTITY');
  const found=row(await reader.query('SELECT value FROM clean.adb_collection_meta WHERE key=$1',[prefix+r.runId]),'RECEIPT_MISSING');
  if(found.value!==JSON.stringify(r))HOLD('RECEIPT_SCOPE');
  closedCounts(row(await queryClosedEpoch(reader,countsSql,[r.runDayIndex],scope,'counts'),'COMMITTED_READBACK'),'COMMITTED_READBACK');
  const readbackObservedDbClockUtc=instant(row(await reader.query('SELECT clock_timestamp() now'),'READER_CLOCK').now);
  if(!ISO(r.observedAtUtc)||!ISO(r.physicalNotAfterUtc)||readbackObservedDbClockUtc<r.observedAtUtc)HOLD('READER_CLOCK');
  // A lost terminal acknowledgement leaves this session uncertain even
  // for a read-only transaction. The owner discards it on failure.
  terminalAttempted=true;await reader.query('COMMIT');begun=false;
  return {...r,status:'CLOSED_INDEX_RETIREMENT_COMMITTED_SEPARATE_CONNECTION',committedAggregateReceiptFound:true,independentConnectionVerified:true,independentRestrictedActorVerified:false,readbackObservedDbClockUtc,committedBeforePhysicalDeadlineVerified:readbackObservedDbClockUtc<r.physicalNotAfterUtc};
 }finally{if(begun&&!terminalAttempted)await reader.query('ROLLBACK');}
}
