// Evidence projection is offline by default. Explicit release metadata mode uses GitHub GET only; no provider, database, signing or mutation.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

// Canonical recovery register parsing and validation, shared with the
// existing offline CI. Projection does not change approved closure decisions.
const sections=new Map([["Failures","F"],["Implementations","I"],["Completion components (not gates)","C"],["Regression tests","T"]]);
const refs=s=>s.split(",").map(s=>s.trim());
function scanRegister(source){
 const seen=new Set(),rows=[],positions=[],lines=source.split(/\r?\n/);
 let prefix;
 for(const [i,line] of lines.entries()){
  const heading=/^## (.+)$/.exec(line);
  if(heading){prefix=sections.get(heading[1]);if(prefix){assert.ok(!seen.has(prefix),"duplicate register section "+prefix);seen.add(prefix);}continue;}
  if(!prefix||!/^\|\s*[FICT]\d{3}\s*\|/.test(line))continue;
  const r=line.split("|").slice(1,-1).map(s=>s.trim());
  assert.equal(r[0][0],prefix,"ID in wrong section: "+r[0]);
  assert.equal(r.length,prefix==="T"?7:prefix==="C"?5:4,"wrong column count: "+r[0]);
  rows.push(r);positions.push(i);
 }
 assert.equal(seen.size,sections.size,"missing register section");
 return {rows,positions,lines};
}
export function parseRegister(source){return scanRegister(source).rows;}
export function validateRegister(rows){
 const ids=new Set(rows.map(r=>r[0]));assert.equal(ids.size,rows.length,"duplicate primary ID");
 for(const prefix of ["F","I","C","T"]){const a=rows.filter(r=>r[0].startsWith(prefix));assert.ok(a.length);a.forEach((r,i)=>assert.equal(r[0],prefix+String(i+1).padStart(3,"0")));}
 for(const r of rows){
  const expected=r[0].startsWith("T")?[[r[3],"F"],[r[4],"I"],[r[5],"C"]]:r[0].startsWith("C")?[[r[3],"F"],[r[4],"I"]]:[[r[3],r[0].startsWith("F")?"I":"F"]];
  for(const [col,prefix] of expected){
   const linked=refs(col);
   assert.equal(new Set(linked).size,linked.length,r[0]+" duplicate reference "+prefix);
   for(const id of linked){assert.ok(ids.has(id),r[0]+" unknown reference "+id);assert.ok(id.startsWith(prefix),r[0]+" wrong reference family "+id);}
  }
 }
 const by=new Map(rows.map(r=>[r[0],r]));
 const tests=rows.filter(r=>r[0].startsWith("T")),matchedF=new Set(),matchedI=new Set();
 for(const row of tests){
  const failures=refs(row[3]);
  for(const f of failures)assert.ok(refs(row[4]).some(id=>refs(by.get(id)[3]).includes(f)),row[0]+" unrelated failure "+f);
  for(const id of refs(row[4])){
   const intersection=refs(by.get(id)[3]).filter(f=>failures.includes(f));
   assert.ok(intersection.length,row[0]+" unrelated implementation "+id);
   matchedI.add(id);intersection.forEach(f=>matchedF.add(f));
  }
 }
 for(const r of rows.filter(r=>r[0].startsWith("F")))assert.ok(matchedF.has(r[0]),"failure without matching implementation regression "+r[0]);
 for(const r of rows.filter(r=>r[0].startsWith("I")))assert.ok(matchedI.has(r[0]),"implementation without matching regression "+r[0]);
 for(const r of rows.filter(r=>/^[FI]/.test(r[0])))for(const id of refs(r[3]))assert.ok(refs(by.get(id)[3]).includes(r[0]),r[0]+" not reciprocated by "+id);
}
export function projectRecoveryRegister(source,matrix){
 const {rows,positions,lines}=scanRegister(source);
 const failureRows=rows.filter(r=>r[0].startsWith("F")),links=new Map(failureRows.map(r=>[r[0],[]]));
 assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,"duplicate primary ID");
 // The implementation's F list is the authored edge. Reverse F links
 // and matrix copies are projections, never independent assignments.
 for(const r of rows.filter(r=>r[0].startsWith("I")))for(const id of refs(r[3])){
  assert.ok(links.has(id),r[0]+" unknown failure "+id);
  assert.ok(!links.get(id).includes(r[0]),r[0]+" duplicate failure "+id);
  links.get(id).push(r[0]);
 }
 function preserveExisting(existing,derived,id){
  assert.ok(Array.isArray(existing)&&new Set(existing).size===existing.length&&existing.every(x=>derived.includes(x)),"existing link would be removed "+id);
 }
 for(const [i,r] of rows.entries())if(r[0].startsWith("F")){
  const derived=links.get(r[0]);assert.ok(derived.length,"failure without implementation "+r[0]);
  preserveExisting(r[3]?refs(r[3]):[],derived,r[0]);
  const value=derived.join(", ");
  if(r[3]!==value){const cols=lines[positions[i]].split("|");cols[cols.length-2]=" "+value+" ";lines[positions[i]]=cols.join("|");r[3]=value;}
 }
 validateRegister(rows);
 const m=JSON.parse(JSON.stringify(matrix));
 assert.ok(m&&Array.isArray(m.failures)&&m.failures.length===failureRows.length,"explicit failure metadata required for every F");
 assert.ok(m.binaryClosure&&m.registerCounts,"missing existing closure metadata");
 const classification={NARROW_CORRECTION_RECORDED:"narrowCorrected",EXACT_CI_GREEN_DEPLOYMENT_PENDING:"exactCiGreenPendingDeployment",PARTIAL_OR_OPEN:"partialOrOpen",HISTORICAL_LOSS_NO_BACKFILL:"historicalLoss"};
 const counts={narrowCorrected:0,exactCiGreenPendingDeployment:0,partialOrOpen:0,historicalLoss:0};
 for(const [i,f] of m.failures.entries()){
  const r=failureRows[i];
  assert.equal(f?.id,r[0],"explicit failure metadata missing or out of order");
  assert.ok(Object.hasOwn(classification,f.classification),"unknown explicit classification "+f.id);
  const closed=f.classification==="NARROW_CORRECTION_RECORDED";
  assert.equal(f.closureStatus,closed?"CLOSED":"NOT_CLOSED","closure decision conflict "+f.id);
  if(closed)assert.equal(f.closureEvidence,r[2],"closed evidence drift "+f.id);
  assert.ok(["P0_SCIENTIFIC","P1_SCIENTIFIC","OPERATIONAL"].includes(f.scientificRisk),"missing explicit risk "+f.id);
  assert.ok(typeof f.next==="string"&&f.next.trim().length>0,"missing explicit acceptance "+f.id);
  const derived=links.get(f.id);preserveExisting(f.implementations,derived,f.id+" matrix");f.implementations=derived.slice();
  counts[classification[f.classification]]++;
 }
 // Explicit classifications, closure evidence, scientific risk and next
 // action are never synthesized. The existing reviewed-closure CI stays.
 m.counts=counts;
 m.binaryClosure={...m.binaryClosure,closed:counts.narrowCorrected,notClosed:failureRows.length-counts.narrowCorrected};
 m.registerCounts={...m.registerCounts,failures:failureRows.length,implementations:rows.filter(r=>r[0].startsWith("I")).length,regressionScenarios:rows.filter(r=>r[0].startsWith("T")).length,incompleteComponents:rows.filter(r=>r[0].startsWith("C")).length};
 return {register:lines.join("\n"),matrix:m};
}

const fail=()=>{throw Error('HOLD_PROGRESS_EVIDENCE_CONTRADICTION');};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT/.test(x)&&Number.isFinite(Date.parse(x));
// Generic offline exact-head CI census for prospective releases, not a
// merge/deploy approval. Required paths must come from the independently
// reviewed release scope, NEVER from the observed run response itself.
const workflowPath=x=>typeof x==='string'&&/^\.github\/workflows\/[A-Za-z0-9_.-]+\.ya?ml$/.test(x);
const runStates=new Set(['queued','in_progress','completed','waiting','requested','pending']);
const terminalConclusions=new Set(['success','failure','cancelled','timed_out','neutral','skipped','action_required','stale','startup_failure']);
// Validate the independently supplied scope before reading either endpoint.
const releasePaths=x=>Array.isArray(x)&&x.every(workflowPath)&&new Set(x).size===x.length;
function exactReleaseScope(head,requiredPaths,retryableOfflinePaths,invalid){
 if(!sha(head)||!releasePaths(requiredPaths)||requiredPaths.length===0||!releasePaths(retryableOfflinePaths)||
    retryableOfflinePaths.some(x=>!requiredPaths.includes(x)))invalid();
}
const positiveId=x=>Number.isSafeInteger(x)&&x>0;
const checkName=x=>typeof x==='string'&&x.length>0&&x.length<=256&&!/[\x00-\x1f\x7f]/.test(x);
const checkKey=(runId,n)=>JSON.stringify([runId,n]);
function exactCheckScope(head,requiredJobs,expectedTotal,invalid){
 if(!sha(head)||!Array.isArray(requiredJobs)||requiredJobs.length===0||
    !requiredJobs.every(j=>j&&positiveId(j.runId)&&checkName(j.name))||
    new Set(requiredJobs.map(j=>checkKey(j.runId,j.name))).size!==requiredJobs.length||
    !Number.isSafeInteger(expectedTotal)||expectedTotal<requiredJobs.length||expectedTotal>1000)invalid();
}
// Shared exact-page reader: both endpoints must prove complete, ordered page
// cardinality before their endpoint-specific identities are interpreted.
function exactReleaseRows(pages,field,invalid){
 if(!Array.isArray(pages)||pages.length===0||pages.length>10)invalid();
 const total=pages[0]?.total_count,rows=[];
 if(!Number.isSafeInteger(total)||total<0||total>1000||pages.length!==Math.max(1,Math.ceil(total/100)))invalid();
 for(const p of pages){
  if(!p||p.total_count!==total||!Array.isArray(p[field])||p[field].length!==Math.min(100,total-rows.length))invalid();
  rows.push(...p[field]);
 }
 if(rows.length!==total)invalid();
 return rows;
}
function exactReleaseLifecycle(r){
 return runStates.has(r.status)&&(r.status==='completed'?terminalConclusions.has(r.conclusion):r.conclusion===null);
}
export function reviewExactReleaseCi({head,requiredPaths,retryableOfflinePaths=[],pages,checks}={}){
 const invalid=()=>{throw Error('HOLD_EXACT_RELEASE_CI_METADATA');};
 exactReleaseScope(head,requiredPaths,retryableOfflinePaths,invalid);
 const rows=exactReleaseRows(pages,'workflow_runs',invalid),ids=new Set(),paths=new Set(),total=rows.length;
 for(const r of rows){
  if(!r||!Number.isSafeInteger(r.id)||r.id<1||ids.has(r.id)||!workflowPath(r.path)||paths.has(r.path)||
     r.head_sha!==head||r.event!=='pull_request'||r.head_repository?.full_name!=='HKcode22/ReplitTranvr'||
     !Number.isSafeInteger(r.run_attempt)||r.run_attempt<1||!exactReleaseLifecycle(r))invalid();
  ids.add(r.id);paths.add(r.path);
 }
 const by=new Map(rows.map(r=>[r.path,r])),retryable=new Set(retryableOfflinePaths);
 const required=requiredPaths.map(path=>{
  const r=by.get(path);
  if(!r)return {path,state:'MISSING'};
  const state=r.run_attempt!==1&&!retryable.has(path)?'UNREVIEWED_RETRY':
   r.status!=='completed'?'PENDING':r.conclusion==='success'?'SUCCESS':'TERMINAL_NON_SUCCESS';
  return {path,runId:r.id,attempt:r.run_attempt,state,conclusion:r.conclusion};
 });
 const additional=rows.filter(r=>!requiredPaths.includes(r.path)).map(r=>({
  path:r.path,runId:r.id,attempt:r.run_attempt,status:r.status,conclusion:r.conclusion
 }));
 const requiredPassed=required.every(r=>r.state==='SUCCESS');
 const result={schema:'v39.phase5b.exact-release-ci-inventory.v1',head,observedRunCount:total,required,additional,
  requiredPassed,allObservedSuccessful:rows.length>0&&rows.every(r=>r.status==='completed'&&r.conclusion==='success'),
  status:requiredPassed?'REVIEWED_CI_SCOPE_SUCCESS_NOT_DEPLOY_AUTHORITY':'REVIEWED_CI_SCOPE_INCOMPLETE',
  independentReleaseReviewVerified:false,jobStepEvidenceVerified:false,productionDeploymentVerified:false,
  githubMutations:0,databaseWrites:0,providerCalls:0,phase6PaidGo:false};
 // Keep the historical workflow-only projection. A prospective combined
 // review supplies independently reviewed jobs and total under this same
 // entrypoint, never a second independently selected head or observed scope.
 if(checks===undefined)return result;
 if(!checks||Object.keys(checks).sort().join('|')!=='expectedTotal|pages|requiredJobs')invalid();
 const jobs=reviewExactReleaseChecks({...checks,head}),runs=new Map(rows.map(r=>[r.id,r]));
 // A check with a matching name/head but no corresponding exact PR run
 // cannot be used as evidence. Neither can an impossible completed run/job
 // lifecycle, or a required job from an unrelated workflow.
 const allJobs=[...jobs.required.filter(j=>j.jobId!==undefined),...jobs.additional];
 if(checks.requiredJobs.some(j=>!required.some(r=>r.runId===j.runId))||
    allJobs.some(j=>!runs.has(j.runId)||(runs.get(j.runId).status==='completed'&&j.status!=='completed')))invalid();
 const metadataPassed=result.requiredPassed&&jobs.metadataPassed;
 return {...result,checkInventory:jobs,metadataPassed,
  status:metadataPassed?'REVIEWED_COMBINED_CI_METADATA_SUCCESS_NOT_DEPLOY_AUTHORITY':'REVIEWED_COMBINED_CI_METADATA_INCOMPLETE'};
}

// Check jobs and workflow runs are different inventories. A complete
// response from one endpoint is not evidence of completeness of the other.
// The caller must supply independently reviewed exact run/name identities
// and expected job count. This is metadata evidence, not job-step proof or
// release authorization; the workflow-level reviewer remains independent.
export function reviewExactReleaseChecks({head,requiredJobs,expectedTotal,pages}={}){
 const invalid=()=>{throw Error('HOLD_EXACT_RELEASE_CHECK_METADATA');};
 const pos=positiveId,name=checkName,key=checkKey;
 exactCheckScope(head,requiredJobs,expectedTotal,invalid);
 const raw=exactReleaseRows(pages,'check_runs',invalid),total=raw.length,rows=[],ids=new Set(),keys=new Set(),suiteRuns=new Map(),runSuites=new Map();
 for(const r of raw){
  const match=typeof r?.details_url==='string'&&/^https:\/\/github\.com\/HKcode22\/ReplitTranvr\/actions\/runs\/([1-9][0-9]*)\/job\/([1-9][0-9]*)$/.exec(r.details_url);
  const runId=match?Number(match[1]):null,suiteId=r?.check_suite?.id,k=key(runId,r?.name);
  if(!r||!pos(r.id)||ids.has(r.id)||!name(r.name)||!pos(runId)||!match||String(r.id)!==match[2]||
     !pos(suiteId)||keys.has(k)||r.head_sha!==head||r.app?.slug!=='github-actions'||r.app?.id!==15368||
     !exactReleaseLifecycle(r)||(suiteRuns.has(suiteId)&&suiteRuns.get(suiteId)!==runId)||(runSuites.has(runId)&&runSuites.get(runId)!==suiteId))invalid();
  ids.add(r.id);keys.add(k);suiteRuns.set(suiteId,runId);runSuites.set(runId,suiteId);
  rows.push({runId,name:r.name,jobId:r.id,suiteId,status:r.status,conclusion:r.conclusion});
 }
 const by=new Map(rows.map(r=>[key(r.runId,r.name),r])),wanted=new Set(requiredJobs.map(j=>key(j.runId,j.name)));
 const required=requiredJobs.map(j=>{
  const r=by.get(key(j.runId,j.name));
  if(!r)return {runId:j.runId,name:j.name,state:'MISSING'};
  return {...r,state:r.status!=='completed'?'PENDING':r.conclusion==='success'?'SUCCESS':'TERMINAL_NON_SUCCESS'};
 });
 const additional=rows.filter(r=>!wanted.has(key(r.runId,r.name)));
 const counts={success:0,skipped:0,neutral:0,pending:0,otherTerminal:0};
 for(const r of rows)counts[r.status!=='completed'?'pending':['success','skipped','neutral'].includes(r.conclusion)?r.conclusion:'otherTerminal']++;
 const expectedCountMatched=total===expectedTotal,requiredPassed=required.every(r=>r.state==='SUCCESS');
 const allObservedAcceptable=total>0&&counts.pending===0&&counts.otherTerminal===0;
 const metadataPassed=expectedCountMatched&&requiredPassed&&allObservedAcceptable;
 return {schema:'v39.phase5b.exact-release-check-inventory.v1',head,expectedTotal,observedJobCount:total,counts,
  expectedCountMatched,requiredPassed,allObservedAcceptable,metadataPassed,required,additional,
  status:metadataPassed?'REVIEWED_CHECK_METADATA_SUCCESS_NOT_DEPLOY_AUTHORITY':'REVIEWED_CHECK_METADATA_INCOMPLETE',
  independentReleaseReviewVerified:false,workflowAttemptVerified:false,jobStepEvidenceVerified:false,productionDeploymentVerified:false,
  githubMutations:0,databaseWrites:0,providerCalls:0,phase6PaidGo:false};
}

// One reusable acquisition adapter for the existing combined reviewer. The
// required paths and jobs are supplied from review, never inferred from GETs.
export function collectExactReleaseCi(scope,readPages){
 const invalid=()=>{throw Error('HOLD_EXACT_RELEASE_READ_SCOPE');};
 if(!scope||!['checks|head|requiredPaths','checks|head|requiredPaths|retryableOfflinePaths'].includes(Object.keys(scope).sort().join('|'))||
    !scope.checks||Object.keys(scope.checks).sort().join('|')!=='expectedTotal|requiredJobs'||typeof readPages!=='function')invalid();
 const {head,requiredPaths,retryableOfflinePaths=[],checks}=scope;
 exactReleaseScope(head,requiredPaths,retryableOfflinePaths,invalid);
 exactCheckScope(head,checks.requiredJobs,checks.expectedTotal,invalid);
 const repo='repos/HKcode22/ReplitTranvr';
 const pages=readPages(repo+'/actions/runs?head_sha='+head+'&event=pull_request&per_page=100');
 const checkPages=readPages(repo+'/commits/'+head+'/check-runs?per_page=100');
 const result=reviewExactReleaseCi({head,requiredPaths,retryableOfflinePaths,pages,checks:{...checks,pages:checkPages}});
 // The older mutating owner path requires all observed workflow runs green.
 // Keep that stronger boundary visible; no additional workflow failure may
 // disappear behind a passing selected scope or an empty/skipped job list.
 return {...result,completeObservedCiPassed:result.metadataPassed&&result.allObservedSuccessful};
}
function githubReleasePages(endpoint){
 return JSON.parse(execFileSync('gh',['api','--method','GET','--paginate','--slurp',endpoint],
  {encoding:'utf8',timeout:30000,maxBuffer:32*1024*1024,stdio:['ignore','pipe','ignore']}));
}

// I219/T216: canonical, queryless, no-provider inventory. Existing F and S
// statuses are source decisions, never implied full engineering acceptance.
export function buildFullFsEngineeringCensus(matrix,sRegister,recoveryRegister){
 const hold=()=>{throw Error('HOLD_FS_ENGINEERING_CENSUS_INCONSISTENT');};
 if(!matrix||!date(matrix.asOfUtc)||!Array.isArray(matrix.failures)||
    !matrix.counts||!matrix.binaryClosure||!matrix.registerCounts||typeof sRegister!=='string')hold();
 const n={closed:0,notClosed:0,operationalOpen:0,scientificDeferred:0};
 const cls={NARROW_CORRECTION_RECORDED:0,EXACT_CI_GREEN_DEPLOYMENT_PENDING:0,PARTIAL_OR_OPEN:0,HISTORICAL_LOSS_NO_BACKFILL:0};
 const risks={OPERATIONAL:[],P0_SCIENTIFIC:[],P1_SCIENTIFIC:[]};
 for(const [i,f] of matrix.failures.entries()){
  if(!f||f.id!=='F'+String(i+1).padStart(3,'0')||
     !Object.hasOwn(cls,f.classification)||!Object.hasOwn(risks,f.scientificRisk)||
     !['CLOSED','NOT_CLOSED'].includes(f.closureStatus)||
     (f.closureStatus==='CLOSED')!==(f.classification==='NARROW_CORRECTION_RECORDED')||
     !Array.isArray(f.implementations)||!f.implementations.length||
     !f.implementations.every(x=>/^I\d{3}$/.test(x))||
     typeof f.next!=='string'||!f.next.trim()||
     (f.closureStatus==='CLOSED'&&!f.closureEvidence))hold();
  cls[f.classification]++;n[f.closureStatus==='CLOSED'?'closed':'notClosed']++;
  if(f.closureStatus==='NOT_CLOSED'){
   risks[f.scientificRisk].push(f.id);
   n[f.scientificRisk==='OPERATIONAL'?'operationalOpen':'scientificDeferred']++;
  }
 }
 if(matrix.failures.length!==matrix.registerCounts.failures||n.closed!==matrix.binaryClosure.closed||
    n.notClosed!==matrix.binaryClosure.notClosed||
    Object.entries({narrowCorrected:cls.NARROW_CORRECTION_RECORDED,
     exactCiGreenPendingDeployment:cls.EXACT_CI_GREEN_DEPLOYMENT_PENDING,
     partialOrOpen:cls.PARTIAL_OR_OPEN,historicalLoss:cls.HISTORICAL_LOSS_NO_BACKFILL})
     .some(([k,v])=>matrix.counts[k]!==v))hold();
 // The end marker belongs to the one canonical S table. A contiguous
 // prefix alone cannot prove that the terminal row was not lost.
 const lines=sRegister.split(/\r?\n/);
 const endMarkers=lines.filter(x=>x.startsWith('<!-- S_SERIES_LAST_ID='));
 if(endMarkers.length!==1)hold();
 const end=/^<!-- S_SERIES_LAST_ID=(S\d{3}) -->$/.exec(endMarkers[0]);
 const rows=lines.filter(x=>/^\|\s*S\d{3}\s*\|/.test(x));
 if(!end||!rows.length||end[1]!=='S'+String(rows.length).padStart(3,'0')||
    lines.indexOf(endMarkers[0])!==lines.indexOf(rows[rows.length-1])+1)hold();
 const simplifications=rows.map((line,i)=>{
  const c=line.split('|').slice(1,-1).map(x=>x.trim());
  if(c.length!==5||c[0]!=='S'+String(i+1).padStart(3,'0')||
     c.slice(1).some(x=>!x)||
     !/(ENG_CLOSED|ENG_OPEN|VALIDATION_PENDING|CODE_COMPLETE_TEST_PENDING)/.test(c[4]))hold();
  return {id:c[0],complexity:c[1],references:c[2],invariant:c[3],recordedStatus:c[4]};
 });
 // Project the existing I/T/C records, not an independent status ledger.
 // Legacy status text is deliberately not interpreted as unfinished code.
 let linkedRegister;
 if(recoveryRegister!==undefined){
  const rows=parseRegister(recoveryRegister);validateRegister(rows);
  const by=Object.fromEntries(["F","I","T","C"].map(k=>[k,rows.filter(r=>r[0].startsWith(k))]));
  for(const [k,count] of [["F","failures"],["I","implementations"],["T","regressionScenarios"],["C","incompleteComponents"]])
   if(by[k].length!==matrix.registerCounts[count])hold();
  for(const [i,f] of matrix.failures.entries())
   if(by.F[i][0]!==f.id||JSON.stringify(refs(by.F[i][3]))!==JSON.stringify(f.implementations)||
      (f.closureStatus==='CLOSED'&&by.F[i][2]!==f.closureEvidence))hold();
  const entries=Object.fromEntries(["I","T","C"].map(k=>[k,by[k].map(r=>({id:r[0],recordedStatus:r[1],scope:r[2],failures:refs(r[3]),
   ...(k==="I"?{}:{implementations:refs(r[4])}),...(k==="T"?{components:refs(r[5]),testPaths:r[6]}:{})}))]));
  const markerCounts=Object.fromEntries(["I","T","C"].map(k=>[k,{
   total:entries[k].length,
   explicitScopedEngClosed:entries[k].filter(x=>/ENG_CLOSED/.test(x.recordedStatus)).length,
   explicitOrchestrationPending:entries[k].filter(x=>/ORCHESTRATION_PENDING/.test(x.recordedStatus)).length
  }]));
  linkedRegister={entries,markerCounts,totalRegisteredIds:rows.length+simplifications.length,
   remainingCodingCount:null,interpretation:"Scoped status markers overlap and historical statuses may be superseded. A complete remaining coding count requires current scope-level reconciliation; open scientific acceptance is not itself an unfinished implementation."};
 }
 return {schema:'v39.phase5b.fs-readonly-engineering-census.v1',matrixAsOfUtc:matrix.asOfUtc,
  counts:{failureFamilies:matrix.failures.length,...n,simplificationFamilies:simplifications.length},
  operationalOpenIds:risks.OPERATIONAL,scientificDeferredIds:[...risks.P0_SCIENTIFIC,...risks.P1_SCIENTIFIC],
  failures:matrix.failures.map(f=>({id:f.id,risk:f.scientificRisk,closure:f.closureStatus,
   classification:f.classification,implementations:[...f.implementations],recordedNext:f.next})),
  simplifications,...(linkedRegister?{linkedRegister}:{}),statusesProjectedOnly:true,scientificAcceptanceVerified:false,
  productionAdoptionVerified:false,githubMutations:0,databaseReads:0,databaseWrites:0,providerCalls:0,phase6PaidGo:false};
}
export function renderFullFsEngineeringCensusMarkdown(c){
 if(c?.schema!=='v39.phase5b.fs-readonly-engineering-census.v1')throw Error('HOLD_FS_ENGINEERING_CENSUS_INCONSISTENT');
 return ['# Canonical F/S engineering census (NO PROVIDER)','',
  c.counts.failureFamilies+' F: '+c.counts.closed+' closed, '+c.counts.notClosed+' open ('+c.counts.operationalOpen+' operational, '+c.counts.scientificDeferred+' scientific). '+c.counts.simplificationFamilies+' S.','',
  '## All F','| ID | Risk | Recorded closure | Implementations |','|---|---|---|---|',
  ...c.failures.map(f=>'| '+f.id+' | '+f.risk+' | '+f.closure+' | '+f.implementations.join(', ')+' |'),'',
  '## All open F, including P0/P1 engineering review','| ID | Recorded next action |','|---|---|',
  ...c.failures.filter(f=>f.closure==='NOT_CLOSED').map(f=>'| '+f.id+' | '+cell(f.recordedNext)+' |'),'',
  '## All S (verbatim recorded scoped status, not invented closure)','| ID | Simplification | Recorded scoped status | References | Retained invariant |','|---|---|---|---|---|',
  ...c.simplifications.map(s=>'| '+s.id+' | '+cell(s.complexity)+' | '+cell(s.recordedStatus)+' | '+cell(s.references)+' | '+cell(s.invariant)+' |'),'',
  ...(c.linkedRegister?[
   '## Complete linked engineering register (recorded status, not automatic closure)','',
   c.linkedRegister.totalRegisteredIds+' total registered IDs across F/I/T/C/S. '+c.linkedRegister.interpretation,'',
   ...["I","T","C"].flatMap(k=>[
    '### '+k+' ('+c.linkedRegister.markerCounts[k].total+')','',
    'Explicit scoped ENG_CLOSED markers: '+c.linkedRegister.markerCounts[k].explicitScopedEngClosed+
     '; explicit ORCHESTRATION_PENDING markers: '+c.linkedRegister.markerCounts[k].explicitOrchestrationPending+'.','',
    '| ID | Recorded status | Scope | Linked F |'+(k==='I'?'':' Linked I |')+(k==='T'?' Linked C | Test paths |':''),
    '|---|---|---|---|'+(k==='I'?'':'---|')+(k==='T'?'---|---|':''),
    ...c.linkedRegister.entries[k].map(x=>'| '+x.id+' | '+cell(x.recordedStatus)+' | '+cell(x.scope)+' | '+x.failures.join(', ')+' |'+
     (k==='I'?'':' '+x.implementations.join(', ')+' |')+(k==='T'?' '+x.components.join(', ')+' | '+cell(x.testPaths)+' |':'')),''
   ])
  ]:[]),
  'Full source text remains in existing closure-matrix.json, RECOVERY_REGISTER.md and SIMPLIFICATION_REGISTER.md. No provider, DB, release or scientific acceptance.',''].join('\n');
}

export function buildProgressReport(matrix,evidence){
 if(!matrix||!date(matrix.asOfUtc)||!Array.isArray(matrix.failures)||!evidence||!date(evidence.observedAtUtc)||!sha(evidence.mainSha)||!Array.isArray(evidence.runs)||!Number.isSafeInteger(evidence.sampleLimit)||evidence.sampleLimit<evidence.runs.length)fail();
 const ids=new Set(),classes={NARROW_CORRECTION_RECORDED:0,EXACT_CI_GREEN_DEPLOYMENT_PENDING:0,PARTIAL_OR_OPEN:0,HISTORICAL_LOSS_NO_BACKFILL:0};
 for(const [i,f] of matrix.failures.entries()){
  if(f.id!==`F${String(i+1).padStart(3,'0')}`||ids.has(f.id)||!Object.hasOwn(classes,f.classification)||!['CLOSED','NOT_CLOSED'].includes(f.closureStatus)||!Array.isArray(f.implementations)||!f.implementations.every(x=>/^I\d{3}$/.test(x))||typeof f.next!=='string')fail();
  if((f.closureStatus==='CLOSED')!==(f.classification==='NARROW_CORRECTION_RECORDED')||(f.closureStatus==='CLOSED'&&!f.closureEvidence))fail();
  ids.add(f.id);classes[f.classification]++;
 }
 const expected={narrowCorrected:classes.NARROW_CORRECTION_RECORDED,exactCiGreenPendingDeployment:classes.EXACT_CI_GREEN_DEPLOYMENT_PENDING,partialOrOpen:classes.PARTIAL_OR_OPEN,historicalLoss:classes.HISTORICAL_LOSS_NO_BACKFILL};
 if(!matrix.counts||Object.entries(expected).some(([k,v])=>matrix.counts[k]!==v))fail();
 const runIds=new Set(),sourceSample={total:0,active:0,queued:0,succeeded:0,failed:0,otherTerminal:0};
 for(const r of evidence.runs){
  if(!Number.isSafeInteger(r.id)||r.id<1||runIds.has(r.id)||!sha(r.headSha)||!['SOURCE','CI','RETENTION','OTHER'].includes(r.lane)||!['queued','in_progress','completed','waiting','requested','pending'].includes(r.status)||
   (r.status!=='completed'&&r.conclusion!==null)||(r.status==='completed'&&!['success','failure','cancelled','timed_out','neutral','skipped','action_required','stale','startup_failure'].includes(r.conclusion)))fail();
  runIds.add(r.id);
  if(r.lane!=='SOURCE'||r.headSha!==evidence.mainSha)continue;
  sourceSample.total++;
  if(r.status==='in_progress')sourceSample.active++;
  else if(r.status!=='completed')sourceSample.queued++;
  else if(r.conclusion==='success')sourceSample.succeeded++;
  else if(['failure','timed_out','startup_failure'].includes(r.conclusion))sourceSample.failed++;
  else sourceSample.otherTerminal++;
 }
 const priority={P0_SCIENTIFIC:0,P1_SCIENTIFIC:1,OPERATIONAL:2};
 const closedFailures=matrix.failures.filter(f=>f.closureStatus==='CLOSED');
 const openFailures=matrix.failures.filter(f=>f.closureStatus==='NOT_CLOSED').sort((a,b)=>(priority[a.scientificRisk]??3)-(priority[b.scientificRisk]??3)||a.id.localeCompare(b.id));
 return {schema:'v39.phase5b.owner-progress-report.v1',observedAtUtc:evidence.observedAtUtc,matrixAsOfUtc:matrix.asOfUtc,mainSha:evidence.mainSha,
  counts:{total:matrix.failures.length,closed:closedFailures.length,notClosed:openFailures.length},classifications:expected,
  sourceSample,runs:evidence.runs,openFailures,closedFailures,actualPreCommitVerified:false,softwareCausalImprovementVerified:false,
  interpretation:'Actions sample only; not a complete study denominator. Green CI, SOURCE success and ACKs cannot prove PRE, Packet B, POST or physical labels.'};
}
const evidenceLinks=(text,revision)=>text.replace(/\]\(([^)]+)\)/g,(match,target)=>/^https?:/.test(target)?match:']('+new URL(target,'https://github.com/HKcode22/ReplitTranvr/blob/'+revision+'/data-collection/phase6/').href+')');
const cell=x=>String(x??'UNCLASSIFIED').replaceAll('|','\\|').replace(/[\r\n]/g,' ');
export function renderProgressMarkdown(r){
 const lines=['# Phase5B recovery progress and evidence', '',`Observed: ${r.observedAtUtc}. Closure matrix: ${r.matrixAsOfUtc}.`, '',
  `**${r.counts.total} failure families: ${r.counts.closed} scoped corrections CLOSED; ${r.counts.notClosed} NOT_CLOSED.**`, '',
  '**Scientific improvement is not demonstrated by these workflow receipts.** Positive PRE/Packet B and separate POST/physical-label evidence remain required. This report does not certify current database counts.', '',
  `Production main: [${r.mainSha.slice(0,8)}](https://github.com/HKcode22/ReplitTranvr/commit/${r.mainSha}).`, '',
  `Recent current-main SOURCE sample: ${r.sourceSample.total} runs; ${r.sourceSample.active} running, ${r.sourceSample.queued} queued/waiting, ${r.sourceSample.succeeded} successful, ${r.sourceSample.failed} failed, ${r.sourceSample.otherTerminal} other terminal. This is not a complete study denominator.`, '',
  'Workflow failures count executions, not unique failure families. In-progress/queued work is not a failure. Successful SOURCE jobs require original receipts and independent database reconciliation before acquisition claims.', '',
  '## Open work in priority order', '', '| ID | Priority | Evidence category | Implementations | Required next evidence/action |','|---|---|---|---|---|',
  ...r.openFailures.map(f=>`| ${f.id} | ${cell(f.scientificRisk)} | ${cell(f.classification)} | ${f.implementations.join(', ')} | ${cell(f.next)} |`), '',
  '## Closed corrections preserved', '', 'These are scoped corrections, not full component or scientific closure. No gate is reopened by this report.', '',
  '| ID | Recorded evidence |','|---|---|',...r.closedFailures.map(f=>`| ${f.id} | ${cell(evidenceLinks(f.closureEvidence,r.mainSha))} |`), '',
  '## Workflow evidence sample', '', '| Run | Lane | SHA | Status | Conclusion |','|---|---|---|---|---|',
  ...r.runs.map(x=>`| [${x.id}](https://github.com/HKcode22/ReplitTranvr/actions/runs/${x.id}) | ${x.lane} | ${x.headSha.slice(0,8)} | ${x.status} | ${x.conclusion??'pending'} |`), '',
  'Regenerate locally: `node scripts/v39_phase5b_progress_report_v39.mjs <closure-matrix.json> <evidence.json>`. This reads existing files only and prints Markdown; it does not refresh evidence or alter production.', ''];
 return lines.join('\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if([5,6].includes(process.argv.length)&&process.argv[2]==='--fs-census'){
   process.stdout.write(renderFullFsEngineeringCensusMarkdown(buildFullFsEngineeringCensus(JSON.parse(readFileSync(process.argv[3],'utf8')),readFileSync(process.argv[4],'utf8'),process.argv[5]===undefined?undefined:readFileSync(process.argv[5],'utf8'))));
  }else if(process.argv.length===5&&process.argv[2]==='--project-register'){
   const projected=projectRecoveryRegister(readFileSync(process.argv[3],'utf8'),JSON.parse(readFileSync(process.argv[4],'utf8')));
   process.stdout.write(JSON.stringify(projected,null,2)+'\n');
  }else if(process.argv.length===4&&process.argv[2]==='--release-ci-github'){
   const result=collectExactReleaseCi(JSON.parse(readFileSync(process.argv[3],'utf8')),githubReleasePages);
   process.stdout.write(JSON.stringify(result,null,2)+'\n');
   if(!result.completeObservedCiPassed)process.exitCode=2;
  }else if(process.argv.length===4&&process.argv[2]==='--release-ci'){
   const result=reviewExactReleaseCi(JSON.parse(readFileSync(process.argv[3],'utf8')));
   process.stdout.write(JSON.stringify(result,null,2)+'\n');
   if(!(result.metadataPassed??result.requiredPassed))process.exitCode=2;
  }else if(process.argv.length===4&&process.argv[2]==='--release-checks'){
   const result=reviewExactReleaseChecks(JSON.parse(readFileSync(process.argv[3],'utf8')));
   process.stdout.write(JSON.stringify(result,null,2)+'\n');
   if(!result.metadataPassed)process.exitCode=2;
  }else{
   if(process.argv.length!==4)throw Error('USAGE');
   process.stdout.write(renderProgressMarkdown(buildProgressReport(JSON.parse(readFileSync(process.argv[2],'utf8')),JSON.parse(readFileSync(process.argv[3],'utf8')))));
  }
 }catch{console.error('HOLD_PROGRESS_REPORT_INVALID_INPUT');process.exitCode=2;}
}
