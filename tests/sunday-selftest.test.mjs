import test from 'node:test';
import assert from 'node:assert/strict';
import {startupDecision,sundaySelftest,stopOnlyOwnedPreview} from '../scripts/sunday-selftest.mjs';
import {EventEmitter} from 'node:events';
test('Sunday startup refuses a stranger or unverified listener without killing anything',()=>{
 for(const status of ['HTTP_LISTENER_WITHOUT_CURRENT_HEALTH_ROUTE',
  'OTHER_OR_UNHEALTHY_HTTP_LISTENER','UNRESPONSIVE_OR_NON_HTTP_LISTENER'])
  assert.throws(()=>startupDecision({port:8800,status}),/UNVERIFIED_OR_OCCUPIED/);
 assert.throws(()=>startupDecision({port:8799,status:'NO_LOCAL_TCP_LISTENER'}),/8800/);
 assert.throws(()=>startupDecision({port:8800,status:'CURRENT_PILOT_HEALTH_ENDPOINT',modelVerified:false}),
  /UNVERIFIED_OR_OCCUPIED/);
});
test('Sunday recognizer selects ephemeral start only when 8800 has no listener',()=>{
 assert.equal(startupDecision({port:8800,status:'NO_LOCAL_TCP_LISTENER'}),'START_TEMPORARY_PILOT');
 assert.equal(startupDecision({port:8800,status:'CURRENT_PILOT_HEALTH_ENDPOINT',modelVerified:true}),
  'REUSE_EXISTING_PILOT');
});
test('Sunday selftest reuses an already verified local pilot and never spawns or stops it',async()=>{
 const calls=[];
 const probe=async port=>({port,status:'CURRENT_PILOT_HEALTH_ENDPOINT',modelVerified:true});
 const result=await sundaySelftest({probe,
  run:(label,path)=>calls.push([label,path]),
  start:()=>{throw Error('Must never launch a second server')}});
 assert.equal(result.listener,'EXISTING_UNCHANGED');
 assert.equal(result.ownedProcessStoppedAfterChecks,false);
 assert.equal(result.websiteRemainsRunningAfterCheck,true);
 assert.equal(result.browserRequiresPersistentServer,true);
 assert.deepEqual(calls.map(x=>x[1]),['scripts/check-preview.mjs','scripts/sunday-demo-check.mjs']);
});
test('Sunday selftest fails closed before any launch or health check when port is foreign',async()=>{
 let launches=0,checks=0;
 await assert.rejects(()=>sundaySelftest({
  probe:async port=>({port,status:'HTTP_LISTENER_WITHOUT_CURRENT_HEALTH_ROUTE'}),
  run:()=>checks++,
  start:()=>launches++
 }),/UNVERIFIED_OR_OCCUPIED/);
 assert.equal(launches,0);assert.equal(checks,0);
});

test('owned preview launch must acknowledge exit and yield empty port before PASS',async()=>{
 const child=new EventEmitter();
 child.stdout=new EventEmitter();child.stderr=new EventEmitter();
 child.exitCode=null;child.signalCode=null;
 const calls=[];
 child.kill=s=>{calls.push(s);queueMicrotask(()=>{child.signalCode='SIGTERM';
  child.emit('exit',null,s)});return true;};
 let probes=0;
 const probe=async port=>{
  assert.equal(port,8800);probes++;
  return {port,status:probes===1||child.signalCode==='SIGTERM'?
   'NO_LOCAL_TCP_LISTENER':'CURRENT_PILOT_HEALTH_ENDPOINT',modelVerified:true};
 };
 const result=await sundaySelftest({probe,
  run:(label,path)=>calls.push(path),start:()=>child});
 assert.equal(result.status,'PILOT_SUNDAY_SELFTEST_PASS');
 assert.equal(result.listener,'TEMPORARY_OWNED_PROCESS');
 assert.equal(result.ownedProcessStoppedAfterChecks,true);
 assert.equal(result.websiteRemainsRunningAfterCheck,false);
 assert.deepEqual(calls.slice(0,2),['scripts/check-preview.mjs','scripts/sunday-demo-check.mjs']);
 assert.equal(calls.at(-1),'SIGTERM');
});
test('owned server that refuses termination cannot report successful Sunday proof',async()=>{
 const child=new EventEmitter();
 child.stdout=new EventEmitter();child.stderr=new EventEmitter();
 child.exitCode=null;child.signalCode=null;child.kill=()=>false;
 let probes=0;
 const probe=async port=>(probes++===0?
  {port,status:'NO_LOCAL_TCP_LISTENER'}:
  {port,status:'CURRENT_PILOT_HEALTH_ENDPOINT',modelVerified:true});
 await assert.rejects(()=>sundaySelftest({probe,run:()=>{},start:()=>child}),
  /Cannot signal only owned pilot preview/);
});
test('already exited child is never signaled',async()=>{
 const child=new EventEmitter();
 let killed=0;child.exitCode=0;child.signalCode=null;
 child.kill=()=>{killed++;return false;};
 await stopOnlyOwnedPreview(child);
 assert.equal(killed,0);
});
