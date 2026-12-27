import {test} from 'node:test';
import assert from 'node:assert/strict';
import {refreshRelayPin,requireInstalledCatalogReadback} from '../scripts/uv022-owner-relay-pin-refresh.mjs';
const code='a'.repeat(40),prior='b'.repeat(40),relay='c'.repeat(40),main='7c17d960b1188ae5ef48dc0cb3021007d9402016';
const branch='phase6b/uv022-clean-restart',now=Date.parse('2026-12-25T00:00:00Z');
const scope=['lane:SOURCE','lane:PREPARE','lane:PRE','pre:T-24h','lane:POST_ACQUIRE','science:POST_REVIEW_ISSUE','science:POST_REVIEW_PUBLISH','science:POST_SETTLE'];
const log=[...scope.map(s=>'2026-12-25T00:00:00Z UV***22_CATALOG_SCOPE '+s+' READONLY_MATCH_NOT_PAID_GO'),...['SOURCE','PRE'].map(k=>'2026-12-25T00:00:00Z UV***22_ADMISSION_OBSERVATION '+k+'_CODE_PIN_CURRENT MATCH')].join('\n');
const opts={code,oldPin:prior,offlineRun:'12345',auditRun:'12346'};
function setup(){
 const map=new Map(),writes=[];
 const put=(p,v)=>map.set(p,v);
 const T='repos/HKcode22/ReplitTranvr',R='repos/HKcode22/TravnrClockRelay';
 put(T+'/git/ref/heads/main',{object:{sha:main}});put(T+'/git/ref/heads/'+branch,{object:{sha:code}});put(R+'/git/ref/heads/main',{object:{sha:relay}});
 const vpath=R+'/actions/variables/';
 for(const [name,value] of Object.entries({P6_RELAY_APPROVED_EXECUTABLE_SHA:relay,TRAVNR_UV022_APPROVED_BRANCH_SHA:prior,TRAVNR_RELAY_MODE:'MULTI_LANE',TRAVNR_RELAY_ROLLING_ROUTE:'INDEPENDENT_WAKE',TRAVNR_RELAY_ROLLING_ENABLED:'1',TRAVNR_UV022_CUTOVER_ENABLED:'1',TRAVNR_UV022_LEGACY_ROUTES_PAUSED:'1',TRAVNR_TARGET_FORWARD_ENV_READY:'1',TRAVNR_APPROVED_TARGET_MAIN_SHA:main,TRAVNR_RELAY_FULL_RETENTION_APPROVED:'1',TRAVNR_ROLLING_POLICY_FROM_UTC:'2026-12-01T00:00:00Z',TRAVNR_ROLLING_POLICY_UNTIL_UTC:'2026-12-29T00:00:00Z'}))put(vpath+name,{value});
 for(const [n,state] of Object.entries({418997269:'active',420741885:'active',417935834:'disabled_manually',413126485:'disabled_manually',413002093:'disabled_manually'}))put(T+'/actions/workflows/'+n,{state});
 const good={status:'completed',conclusion:'success'},r={...good,head_sha:code,head_branch:branch};
 put(T+'/actions/workflows/454313106/runs?branch='+branch+'&per_page=100',{workflow_runs:[{...r,id:12345}]});
 put(T+'/actions/runs/12345',{...r,workflow_id:454313106});put(T+'/actions/runs/12345/jobs?per_page=100',{jobs:['regression','pg16-disposable','pg16-authentic-sql-contracts','complete-main-offline','pg16-day-publication'].map(name=>({...good,name}))});
 put(T+'/actions/runs/12346',{...r,workflow_id:418997269,event:'workflow_dispatch',run_attempt:1,created_at:'2026-12-25T00:00:00Z'});put(T+'/actions/runs/12346/jobs?per_page=100',{jobs:[{...good,name:'protected-branch-existing-actors-readonly',id:12347},{name:'provider',conclusion:'skipped'}]});
 put(T+'/environments/phase6-protected-runtime/secrets?per_page=100',{secrets:['UV022_APPROVED_SOURCE_CODE_SHA','UV022_APPROVED_PRE_CODE_SHA','UV022_PROTECTED_ROLE_PLAN_BASE64','UV022_PROTECTED_ROLE_PLAN_SHA256'].map(name=>({name,updated_at:'2026-12-24T23:59:00Z'}))});
 const api={get:p=>{assert(map.has(p),p);return structuredClone(map.get(p))},log:p=>{assert.equal(p,T+'/actions/jobs/12347/logs');return log},patch:(p,b)=>{assert(map.has(p),'no creation');writes.push([p,b]);put(p,{value:b.value})}};
 return {api,map,writes,T,R,vpath};
}
test('G17 exact receipt distinguishes candidate success from installed catalog match',()=>{
 assert(requireInstalledCatalogReadback(log));
 assert.throws(()=>requireInstalledCatalogReadback(log.split('\n').slice(1).join('\n')),/INSTALLED_CATALOG_READBACK/);
 assert.throws(()=>requireInstalledCatalogReadback(log+'\n'+log.split('\n')[0]),/INSTALLED_CATALOG_READBACK/);
 assert.throws(()=>requireInstalledCatalogReadback(log.replace('SOURCE_CODE_PIN_CURRENT MATCH','SOURCE_CODE_PIN_CURRENT HOLD')),/EXACT_ACTOR_PIN_READBACK/);
});
test('G17 audit no writes; apply updates only existing branch pin, idempotent thereafter',async()=>{
 const x=setup();const audit=await refreshRelayPin(opts,x.api,now);assert.equal(audit.pinChanged,false);assert.equal(x.writes.length,0);
 const result=await refreshRelayPin({...opts,apply:true},x.api,now);assert.equal(result.pinChanged,true);assert.equal(result.paidGo,false);
 assert.deepEqual(x.writes,[[x.vpath+'TRAVNR_UV022_APPROVED_BRANCH_SHA',{name:'TRAVNR_UV022_APPROVED_BRANCH_SHA',value:code}]]);
 assert.equal((await refreshRelayPin({...opts,apply:true},x.api,now)).pinChanged,false);assert.equal(x.writes.length,1);
});
test('G17 stale, missing, or candidate-only evidence refuses prior to any patch',async()=>{
 const offenders=[x=>x.map.get(x.T+'/actions/workflows/454313106/runs?branch='+branch+'&per_page=100').workflow_runs.push({id:12348,head_sha:code,status:'completed',conclusion:'failure'}),x=>x.map.get(x.T+'/environments/phase6-protected-runtime/secrets?per_page=100').secrets[0].updated_at='2026-12-25T00:00:01Z',x=>x.map.set(x.vpath+'TRAVNR_UV022_APPROVED_BRANCH_SHA',{value:'d'.repeat(40)}),x=>x.map.set(x.T+'/actions/runs/12345',{head_sha:code,conclusion:'failure'}),x=>x.api.log=()=> '15 READY_FOR_REVIEW',x=>x.map.set(x.T+'/actions/workflows/413126485',{state:'active'}),x=>x.map.set(x.vpath+'TRAVNR_ROLLING_POLICY_UNTIL_UTC',{value:'2026-12-24T00:00:00Z'}),x=>x.map.set(x.R+'/git/ref/heads/main',{object:{sha:'d'.repeat(40)}})];
 for(const modify of offenders){const x=setup();modify(x);await assert.rejects(refreshRelayPin({...opts,apply:true},x.api,now),/UV022_RELAY_PIN_REFRESH_/);assert.equal(x.writes.length,0)}
});
test('G17 branch moves during review; no patch',async()=>{
 const x=setup(),read=x.api.get;let count=0;x.api.get=p=>p===x.T+'/git/ref/heads/'+branch&&++count>1?{object:{sha:'d'.repeat(40)}}:read(p);
 await assert.rejects(refreshRelayPin({...opts,apply:true},x.api,now),/PREWRITE_DRIFT/);assert.equal(x.writes.length,0);
});
