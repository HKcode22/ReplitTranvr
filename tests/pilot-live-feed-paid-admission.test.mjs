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
});

test('paid admission without original retention rights fails before opening storage',()=>{
 const r=invoke([],{PILOT_LIVE_PAID_AUTHORIZED:'YES',PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED:''});
 assert.equal(r.status,2,r.stderr);assert.match(r.stderr,/PILOT_ADB_RETENTION_NOT_AUTHORIZED/);
});
