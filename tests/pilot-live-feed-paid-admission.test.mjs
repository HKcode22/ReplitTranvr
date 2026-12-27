import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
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
 assert.equal(j.model.version,'travnr-combined-v3');assert.equal(j.report.scoringPolicy,'travnr-combined-v3.1-faa-plan');assert.equal(j.model.componentCount,9);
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


test('local grade mode needs no provider key or provider configuration and cannot acquire sources',()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-grade-only-'));
 try{
  const r=invoke(['--grade'],{LIVE_STORE:'fs',LIVE_DATA_DIR:dir,LIVE_WATCHLIST:'/nonexistent',
    AERODATABOX_API_KEY:'',AERODATABOX_PROVIDER:'INVALID_PROVIDER_MUST_NOT_BE_CONSTRUCTED',
    AERODATABOX_DAILY_UNIT_CAP:'INVALID',PILOT_LIVE_PAID_AUTHORIZED:'NO',
    PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED:'NO',ALERT_EMAIL_MODE:'send'});
  assert.equal(r.status,0,r.stderr);
  const j=JSON.parse(r.stdout);assert.equal(j.mode,'LOCAL_GRADE_ONLY');
  assert.equal(j.paidCalls,0);assert.equal(j.providerClientConstructed,false);
  assert.equal(j.customerDataRead,false);assert.equal(j.customerReady,false);
  assert.equal(j.grades.gradedFlights,0);assert.equal(j.grades.rawGradeRecords,0);
  assert.equal(existsSync(join(dir,'ledger')),false);
  assert.equal(existsSync(join(dir,'originals')),false);
  assert.equal(existsSync(join(dir,'.pilot-feed-exclusive.lock')),false);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
