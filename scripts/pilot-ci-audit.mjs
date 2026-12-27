#!/usr/bin/env node
// Read-only GitHub pilot CI history. Workflow lifecycle != model training seconds.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const REPO='HKcode22/ReplitTranvr';
const conclusions=new Set(['success','failure','cancelled','neutral','timed_out','skipped','startup_failure','action_required']);
const fail=s=>{throw Error('PILOT_CI_AUDIT_REFUSED: '+s);};
const time=s=>{const t=Date.parse(s);if(!Number.isFinite(t))fail('bad CI datetime');return t;};
export function auditWorkflowHistory(runs,{totalCount=null,at='2026-12-22T00:00:00.000Z'}={}){
 time(at);
 if(!Array.isArray(runs)||runs.length<1||runs.length>1500)fail('bounded original CI list');
 const ids=new Set(),rows=[];
 for(const x of runs){
  if(!x||!Number.isSafeInteger(x.id)||x.id<1||ids.has(x.id))fail('duplicate/invalid run');
  ids.add(x.id);
  if(typeof x.name!=='string'||x.name.length<4||x.name.length>300||/[\r\n<>]/.test(x.name)||
   !/^[0-9a-f]{40}$/.test(x.head_sha)||(x.head_branch&&x.head_branch!=='pilot'))fail('wrong name, SHA or branch');
  if(!['completed','in_progress','queued','waiting','requested','pending'].includes(x.status))fail('bad run status');
  if(x.status==='completed'&&!conclusions.has(x.conclusion))fail('unrecognized completed status');
  const born=time(x.created_at),started=x.run_started_at?time(x.run_started_at):null,last=time(x.updated_at);
  if(last<born||(started!==null&&(started<born-300000||last<started)))fail('bad CI chronology');
  rows.push({id:x.id,name:x.name,sha:x.head_sha,createdAt:x.created_at,
   status:x.status,conclusion:x.conclusion??null,
   lifecycleMin:x.status==='completed'&&started!==null?Math.round((last-started)/6000)/10:null});
 }
 if(totalCount!==null&&(!Number.isSafeInteger(totalCount)||totalCount<rows.length))fail('invalid API total');
 rows.sort((a,b)=>time(b.createdAt)-time(a.createdAt)||b.id-a.id);
 const by=new Map(),counts={success:0,failure:0,cancelled:0,active:0,other:0};
 for(const x of rows){
  const state=x.status==='completed'?x.conclusion:'active';
  counts[Object.hasOwn(counts,state)?state:'other']++;
  if(!by.has(x.name))by.set(x.name,[]);
  by.get(x.name).push(x);
 }
 const latest=[...by.values()].map(h=>h[0]).sort((a,b)=>a.name.localeCompare(b.name));
 const recovered=[];
 for(const [name,h] of by){
  const older=h.filter(x=>x.conclusion==='failure').map(x=>x.id);
  if(h[0].status==='completed'&&h[0].conclusion==='success'&&older.length)
   recovered.push({name,newestSuccess:h[0].id,olderFailures:older});
 }
 return {schema:'travnr-pilot-ci-health-v1',at,branch:'pilot',inspected:rows.length,
  providerTotal:totalCount,partial:totalCount!==null&&totalCount>rows.length,
  workflows:latest.length,counts,
  long:rows.filter(x=>x.lifecycleMin!==null&&x.lifecycleMin>=45).sort((a,b)=>b.lifecycleMin-a.lifecycleMin),
  latest,unresolved:latest.filter(x=>x.status==='completed'&&x.conclusion!=='success'),
  active:latest.filter(x=>x.status!=='completed'),recovered,
  physicalCustomerModelAcceptance:false,originalPeerModelFitSecondsMeasured:false,
  durationIsWorkflowLifecycleNotModelFit:true};
}
const url=id=>'https://github.com/'+REPO+'/actions/runs/'+id;
const safe=x=>String(x??'unknown').replace(/\|/g,'/');
export function markdown(a){
 if(a?.schema!=='travnr-pilot-ci-health-v1')fail('invalid report schema');
 return ['# Travnr pilot — read-only CI reliability report','',
  'Generated '+a.at+' from '+a.inspected+' GitHub pilot Actions runs. Workflow families: '+a.workflows+'.',
  'Provider count '+a.providerTotal+'; partial '+a.partial+'.',
  'Succeeded '+a.counts.success+', failed '+a.counts.failure+', cancelled '+a.counts.cancelled+', active '+a.counts.active+', other '+a.counts.other+'.','',
  '## Long runs: workflow lifecycle, not fitting CPU','',
  '| Run | Workflow | Approx min | Status |','|---|---|---:|---|',
  ...a.long.slice(0,100).map(x=>'| [#'+x.id+']('+url(x.id)+') | '+safe(x.name)+' | '+x.lifecycleMin+' | '+safe(x.conclusion)+' |'),'',
  '## Latest workflow family state','',
  '| Workflow | Latest run | State |','|---|---|---|',
  ...a.latest.map(x=>'| '+safe(x.name)+' | [#'+x.id+']('+url(x.id)+') | '+safe(x.status==='completed'?x.conclusion:x.status)+' |'),'',
  '## Earlier failures followed by same-name success','',
  ...a.recovered.map(x=>'- '+safe(x.name)+': [#'+x.newestSuccess+']('+url(x.newestSuccess)+') succeeded after '+x.olderFailures.join(', ')+'.'),'',
  'Different commits can use different models, source cohorts and acceptance checks. This audit never certifies model accuracy, commercial rights, original source custody, customer readiness or paid runner minutes.',
  'Cancelled runners and missing checkpoints are not proof that ML fit failed. Active workflows are not automatically successes or failures.',
  'No paid provider, real mailbox, production database or GitHub write/dispatch is invoked by this audit.',''].join('\n');
}
async function readGitHub(maxPages){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!=='refs/heads/pilot'||
  process.env.GITHUB_REPOSITORY!==REPO||!process.env.GITHUB_TOKEN)fail('authorized pilot CI token required');
 let all=[],totalCount=0;
 for(let i=1;i<=maxPages;i++){
  const res=await fetch('https://api.github.com/repos/'+REPO+'/actions/runs?branch=pilot&per_page=100&page='+i,
   {headers:{accept:'application/vnd.github+json',authorization:'Bearer '+process.env.GITHUB_TOKEN}});
  if(!res.ok)fail('API page '+i+' returned '+res.status);
  const obj=await res.json();
  if(!Array.isArray(obj.workflow_runs)||!Number.isSafeInteger(obj.total_count))fail('API schema changed');
  all.push(...obj.workflow_runs);totalCount=obj.total_count;
  if(obj.workflow_runs.length<100)break;
 }
 return {runs:all,totalCount};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const args=process.argv.slice(2),outAt=args.indexOf('--out');
  if(outAt<0||!args[outAt+1])fail('output dir required');
  let data;
  if(args.includes('--github')){
   const p=args.indexOf('--pages'),n=p<0?3:Number(args[p+1]);
   if(!Number.isSafeInteger(n)||n<1||n>12)fail('pages 1..12 only');
   data=await readGitHub(n);
  }else{
   const q=args.indexOf('--input');if(q<0||!args[q+1])fail('input fixture required');
   const x=JSON.parse(readFileSync(args[q+1],'utf8'));
   data={runs:x.workflow_runs,totalCount:x.total_count??null};
  }
  const result=auditWorkflowHistory(data.runs,{totalCount:data.totalCount,at:new Date().toISOString()});
  const dir=resolve(args[outAt+1]);mkdirSync(dir,{recursive:true});
  writeFileSync(resolve(dir,'report.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  writeFileSync(resolve(dir,'report.md'),markdown(result),{flag:'wx'});
  console.log(JSON.stringify({status:'PILOT_CI_AUDIT_READONLY_PASS',runs:result.inspected,
   counts:result.counts,partial:result.partial,modelAccuracyCertified:false}));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
