import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const script=resolve(root,'scripts/live-feed.mjs');
function invoke(args,env={}){
 return spawnSync(process.execPath,[script,...args],{
  cwd:root,encoding:'utf8',timeout:30000,
  env:{...process.env,AERODATABOX_API_KEY:'LOCAL_FAKE_KEY_NEVER_SEND',
   PILOT_LIVE_PAID_AUTHORIZED:'',PILOT_ADVISOR_EMAIL_SEND_AUTHORIZED:'',
   ALERT_EMAIL_MODE:'shadow',...env}
 });
}
test('live one-cycle and loop refuse paid access by default despite existing key',()=>{
 for(const args of [[],['--loop']]){
  const r=invoke(args);assert.equal(r.status,2,r.stderr);
  assert.match(r.stderr,/PILOT_LIVE_PAID_NOT_AUTHORIZED/);
 }
});
test('real external email requires independent authorization beyond paid API consent',()=>{
 const r=invoke([],{PILOT_LIVE_PAID_AUTHORIZED:'YES',ALERT_EMAIL_MODE:'send'});
 assert.equal(r.status,2,r.stderr);
 assert.match(r.stderr,/PILOT_ADVISOR_EMAIL_NOT_AUTHORIZED/);
});
test('fully fake dry run remains safely usable',()=>{
 const r=invoke(['--dry-run'],{AERODATABOX_API_KEY:''});
 assert.equal(r.status,0,r.stderr);
 assert.match(r.stdout,/SYNTHETIC dry run/);
 const j=JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
 assert.equal(j.passed,true);assert.equal(j.mode,'SYNTHETIC_ONLY');
 assert.equal(j.paidCalls,0);assert.equal(j.realFlightRows,0);
 assert.equal(j.independentOutcomeRows,0);assert.equal(j.prospectiveAccuracyMeasured,false);
 assert.equal(j.customerReady,false);assert.equal(j.storage,'memory');
 assert.equal(j.model.version,'travnr-combined-v2');assert.equal(j.model.componentCount,9);
 assert.deepEqual(j.model.horizonsHours,[24,6,2]);
 assert.match(j.model.artifactSetSha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(j.chain,{ok:true,count:1});
});

test('paid admission without original retention rights fails before opening storage',()=>{
 const r=invoke([],{PILOT_LIVE_PAID_AUTHORIZED:'YES',PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED:''});
 assert.equal(r.status,2,r.stderr);assert.match(r.stderr,/PILOT_ADB_RETENTION_NOT_AUTHORIZED/);
});

test('unknown or contradictory modes refuse before paid acquisition or opening a store',()=>{
 for(const args of [['--dryrun'],['--status','--loop'],['--dry-run','--loop'],['--grade','--grade']]){
  const r=invoke(args,{PILOT_LIVE_PAID_AUTHORIZED:'YES',PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED:'YES'});
  assert.equal(r.status,2,r.stderr);assert.match(r.stderr,/PILOT_FEED_MODE_REFUSED/);
 }
});
test('invalid or too-short authorized loop interval refuses before storage',()=>{
 for(const v of ['0','-1','NaN','1.5','14','1441','Infinity']){
  const r=invoke(['--loop'],{PILOT_LIVE_PAID_AUTHORIZED:'YES',PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED:'YES',LIVE_CYCLE_MINUTES:v});
  assert.equal(r.status,2,r.stderr);assert.match(r.stderr,/PILOT_FEED_INTERVAL_REFUSED/);
 }
});
test('dry run ignores live authorization, email, storage and watchlist configuration',()=>{
 const r=invoke(['--dry-run'],{PILOT_LIVE_PAID_AUTHORIZED:'YES',PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED:'YES',
  PILOT_ADVISOR_EMAIL_SEND_AUTHORIZED:'YES',ALERT_EMAIL_MODE:'send',LIVE_STORE:'replit',LIVE_WATCHLIST:'/nonexistent'});
 assert.equal(r.status,0,r.stderr);
 const j=JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
 assert.equal(j.passed,true);assert.equal(j.storage,'memory');assert.equal(j.paidCalls,0);
});
