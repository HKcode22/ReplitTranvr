import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
test('real audit process reads escape-bearing gh logs privately and retains no-proof failures',()=>{
 const dir=mkdtempSync(join(tmpdir(),'p5b-audit-cli-'));
 const head='a'.repeat(40),path='.github/workflows/phase5-one-signed-day-source-child-dispatch.yml';
 const run={id:123,head_sha:head,event:'workflow_dispatch',head_branch:'main',run_attempt:1,status:'completed',conclusion:'success',created_at:'2026-11-27T13:00:00Z',workflow_id:7,path};
 const job={id:456,name:'exact-private-source-existing-one-get-child',run_id:123,head_sha:head,run_attempt:1,status:'completed',conclusion:'success',steps:[
  {name:'Admission for real actor preflight ONLY (no paid capability)',conclusion:'skipped'},
  {name:'Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child',conclusion:'success',started_at:'2026-11-27T13:00:00Z',completed_at:'2026-11-27T13:01:00Z'}]};
 const log='\u001b[31mPRIVATE_RAW_DO_NOT_PRINT\u001b[0m\n'+['PREARM_COMMITTED','RESERVATION_CONFIRMED','HTTP_OK','ORIGINAL_PERSIST_CONFIRMED','OUTCOME_TIMELY'].map(x=>'2026-11-27T13:00:30Z P6_SOURCE_DIAG '+x).join('\n');
 const mock=`#!${process.execPath}\nconst a=process.argv.slice(2),p=a.find(x=>x.startsWith('repos/'));const out=x=>console.log(JSON.stringify(x));
 if(a.includes('user'))console.log('HKcode22');
 else if(p.endsWith('/git/ref/heads/main'))out({object:{sha:${JSON.stringify(head)}}});
 else if(p.includes('/compare/'))process.exit(1);
 else if(p.includes('/actions/jobs/')){if(!a.includes('--allow-escape-sequences')||process.env.P5B_TEST_LOG_DENIED==='1')process.exit(1);process.stdout.write(${JSON.stringify(log)});}
 else if(p.includes('/actions/runs/123/jobs'))out({total_count:1,jobs:[${JSON.stringify(job)}]});
 else if(p.includes('/runs?')){const q=new URLSearchParams(p.split('?')[1]);if(process.env.P5B_TEST_CURRENT_INTERVAL==='1'&&q.get('created')!=='2026-11-27T12:00:00Z..2026-11-27T14:00:00Z')process.exit(1);out({total_count:1,workflow_runs:[${JSON.stringify(run)}]});}
 else out({id:7,path:${JSON.stringify(path)}});\n`;
 try{
  writeFileSync(join(dir,'gh'),mock,{mode:0o700});
  for(const denied of ['0','1']){
   const r=spawnSync(process.execPath,[resolve('scripts/v39_phase5b_paid_child_audit_owner.mjs'),head],{encoding:'utf8',env:{...process.env,PATH:dir+':'+process.env.PATH,P5B_TEST_LOG_DENIED:denied},timeout:10000});
   assert.equal(r.status,0,r.stderr);const x=JSON.parse(r.stdout);
   assert.equal(x.receipts[0].status,denied==='0'?'TIMELY_ORIGINAL_REPORTED_BY_CHILD':'PAID_STEP_LOG_UNAVAILABLE_OR_NO_DIAGNOSTIC');
   assert.equal(x.actualPreCommitVerified,false);assert.equal(x.providerBillingVerified,false);
   assert.doesNotMatch(r.stdout,/PRIVATE_RAW_DO_NOT_PRINT|\u001b/);
  }
  const interval=spawnSync(process.execPath,[resolve('scripts/v39_phase5b_paid_child_audit_owner.mjs'),head,head,'2026-11-27T12:00:00Z','2026-11-27T14:00:00Z'],{encoding:'utf8',env:{...process.env,PATH:dir+':'+process.env.PATH,P5B_TEST_CURRENT_INTERVAL:'1',P5B_TEST_LOG_DENIED:'0'},timeout:10000});
  assert.equal(interval.status,0,interval.stderr);
  const current=JSON.parse(interval.stdout);
  assert.equal(current.status,'EXACT_MAIN_PAID_CHILD_AUDIT_NOT_BILLING_OR_PRE_PROOF');
  assert.deepEqual(current.createdIntervalUtc,['2026-11-27T12:00:00Z','2026-11-27T14:00:00Z']);
  assert.equal(current.historicalCreatedIntervalUtc,null);
  assert.equal(current.allMatchingTerminalRunsSelected,true);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('historical audit is read-only, bounded by exact ancestor, UTC interval and immutable main',()=>{
 const dir=mkdtempSync(join(tmpdir(),'p5b-historical-audit-'));
 const main='a'.repeat(40),old='b'.repeat(40),path='.github/workflows/phase5-one-signed-day-source-child-dispatch.yml';
 const run={id:123,head_sha:old,event:'workflow_dispatch',head_branch:'main',run_attempt:1,status:'completed',conclusion:'success',created_at:'2026-12-11T13:00:00Z',workflow_id:7,path};
 const job={id:456,name:'exact-private-source-existing-one-get-child',run_id:123,head_sha:old,run_attempt:1,status:'completed',conclusion:'success',steps:[
  {name:'Admission for real actor preflight ONLY (no paid capability)',conclusion:'skipped'},
  {name:'Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child',conclusion:'success',started_at:'2026-12-11T13:00:00Z',completed_at:'2026-12-11T13:01:00Z'}]};
 const log=['PREARM_COMMITTED','RESERVATION_CONFIRMED','HTTP_STARTED','HTTP_NO_CONTENT','FIDS_BODY_UNAVAILABLE','OUTCOME_UNOBSERVED'].map(x=>'2026-12-11T13:00:30Z P6_SOURCE_DIAG '+x).join('\n');
 const mock=`#!${process.execPath}
const a=process.argv.slice(2),p=a.find(x=>x.startsWith('repos/'));const out=x=>console.log(JSON.stringify(x));
 if(a.includes('user'))console.log('HKcode22');
 else if(p.endsWith('/git/ref/heads/main'))out({object:{sha:${JSON.stringify(main)}}});
 else if(p.includes('/compare/'))out({status:process.env.P5B_TEST_MODE==='diverged'?'diverged':'ahead',behind_by:0,ahead_by:2,base_commit:{sha:${JSON.stringify(old)}},merge_base_commit:{sha:${JSON.stringify(old)}}});
 else if(p.includes('/actions/jobs/')){if(!a.includes('--allow-escape-sequences'))process.exit(1);process.stdout.write(${JSON.stringify(log)});}
 else if(p.includes('/actions/runs/123/jobs'))out({total_count:1,jobs:[${JSON.stringify(job)}]});
 else if(p.includes('/runs?')){const q=new URLSearchParams(p.split('?')[1]);if(q.get('head_sha')!==${JSON.stringify(old)}||q.get('created')!=='2026-12-11T12:00:00Z..2026-12-11T16:00:00Z')process.exit(1);out({total_count:1,workflow_runs:[{...${JSON.stringify(run)},...(process.env.P5B_TEST_MODE==='out-of-range'?{created_at:'2026-12-11T17:00:00Z'}:{})}]});}
 else out({id:7,path:${JSON.stringify(path)}});
`;
 try{
  writeFileSync(join(dir,'gh'),mock,{mode:0o700});
  const invoke=(mode,from='2026-12-11T12:00:00Z',to='2026-12-11T16:00:00Z')=>spawnSync(process.execPath,[resolve('scripts/v39_phase5b_paid_child_audit_owner.mjs'),main,old,from,to],{encoding:'utf8',env:{...process.env,PATH:dir+':'+process.env.PATH,P5B_TEST_MODE:mode},timeout:10000});
  const ok=invoke('ok');assert.equal(ok.status,0,ok.stderr);const x=JSON.parse(ok.stdout);
  assert.equal(x.head,old);assert.equal(x.currentMainSha,main);assert.equal(x.counts.HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF,1);
  assert.equal(x.providerCalls,0);assert.equal(x.databaseWrites,0);assert.equal(x.actualPreCommitVerified,false);
  for(const r of [invoke('diverged'),invoke('out-of-range'),invoke('ok','2026-12-11T12:00:00Z','2026-12-13T16:00:00Z'),invoke('ok','2026-02-30T12:00:00Z')]){assert.equal(r.status,2);assert.equal(r.stdout,'');}
 }finally{rmSync(dir,{recursive:true,force:true});}
});
