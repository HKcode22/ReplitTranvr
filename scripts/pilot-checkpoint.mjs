#!/usr/bin/env node
// Read-only local status and evidence location. No network, DB, provider, secret or writes.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseTiers,summary} from './tiers.mjs';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
function git(...args){try{return execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return 'UNKNOWN'}}
const branch=git('branch','--show-current'),head=git('rev-parse','HEAD');
const name=JSON.parse(read('package.json')).name;
const conf=read('.replit');
const expected=/^run = "npm run demo:public"$/m.test(conf)&&/^localPort = 8800$/m.test(conf);
const tracked=git('ls-files','--','.replit')==='.replit';
const status=git('status','--porcelain','--','.replit');
const entries=parseTiers(read('governance/TIERS/REGISTER.md'));
const counts=summary(entries);
const open=entries.filter(x=>x.status!=='VERIFIED');
const divergence=git('rev-list','--left-right','--count','HEAD...refs/remotes/origin/pilot');
const columns=divergence.match(/^(\d+)\s+(\d+)$/);
const localUnique=columns?Number(columns[1]):null;
const remoteUnique=columns?Number(columns[2]):null;
const syncState=columns===null?'REMOTE_REF_NOT_FETCHED':
  localUnique&&remoteUnique?'DIVERGED_KEEP_LOCAL_COMMITS':
  remoteUnique?'FAST_FORWARD_AVAILABLE':
  localUnique?'LOCAL_AHEAD':'ALIGNED';
const report={dateUtc:new Date().toISOString(),project:name,branch,head,
 sync:{localUniqueCommits:localUnique,remoteUniqueCommits:remoteUnique,state:syncState,
 recommendedSafeCommand:'npm run pilot:sync (uses local-only .replit divergence guard)'},
 preview:{expectedRunCommand:expected,trackedReplit:tracked,localReplitStatus:status||'CLEAN',
   expectedPort:8800,healthCheckCommand:'npm run preview:check',operatorPreviewIsNotCustomerPortal:true},
 evidence:{canonicalTierCount:entries.length,counts,remainingOpenCount:open.length,
  namedBlockers:open.filter(x=>x.status==='BLOCKED').map(x=>x.id),
  latestKnownCheckpoint:'checkpoints-progress/LATEST_PILOT_HANDOFF.md',actualCiMustBeCheckedAtExactHead:true},
 scope:{pilotOnly:true,paidCollection:false,productionDeploymentChanged:false}};
console.log(JSON.stringify(report,null,2));
if(branch!=='pilot'||name!=='travnr-independent-pilot'||!expected||!tracked){
 console.error('PILOT_CHECKPOINT_FAIL: wrong checkout or Replit run configuration');
 process.exitCode=1;
}
