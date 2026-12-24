#!/usr/bin/env node
// Author an immutable, timestamped pilot engineering progress report in Git.
// This is intentionally local and offline; it never starts model training,
// fetches provider data, deploys code, or labels a source job as successful.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseTiers} from './tiers.mjs';
export const ROOT=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8'}).trim();
export const checkpointFilename=(stamp,sha)=>{
 if(!(stamp instanceof Date)||!Number.isFinite(stamp.getTime())||
    !/^[a-f0-9]{40}$/.test(sha))throw Error('Invalid UTC time/base Git SHA');
 return stamp.toISOString().replace(/[:.]/g,'-')+'-'+sha.slice(0,12)+'.md';
};
export function changedFileInventory(root,baseSha){
 const rows=new Map();
 const parse=(raw,untracked=false)=>raw.split('\n').filter(Boolean).forEach(line=>{
  const parts=line.split('\t');
  const status=untracked?(line.slice(0,2).trim()||'??'):parts.shift();
  const path=untracked?line.slice(3).trim():parts.join('\t').trim();
  if(path)rows.set(path,{status,path});
 });
 try{parse(execFileSync('git',['diff','--name-status',baseSha,'--'],{cwd:root,encoding:'utf8'}).trim())}catch{}
 try{parse(execFileSync('git',['status','--short','--untracked-files=all'],{cwd:root,encoding:'utf8'}).trimEnd(),true)}catch{}
 return [...rows.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
const inventoryMarkdown=rows=>{
 if(!Array.isArray(rows)||rows.length===0)
  return '- No uncommitted file changes were visible when this checkpoint was authored; inspect the bound parent commit for the preceding batch.';
 const tick=String.fromCharCode(96);
 return '| Status | Exact path |\n|---|---|\n'+rows.map(x=>
  '| '+String(x.status).replaceAll('|','\\|')+' | '+tick+String(x.path).replaceAll(tick,'\\'+tick)+tick+' |').join('\n');
};
export function renderCheckpoint({at,baseSha,summary,changes,ciRuns,tiers,fileInventory=[]}){
 if(!(at instanceof Date)||!Number.isFinite(at.getTime())||
    !/^[a-f0-9]{40}$/.test(baseSha)||typeof summary!=='string'||
    summary.length<12||summary.length>600||!Array.isArray(changes)||
    changes.length<1||changes.length>15||
    changes.some(x=>typeof x!=='string'||x.length<12||x.length>1200)||
    !Array.isArray(ciRuns)||!Array.isArray(tiers))
  throw Error('Incomplete or malformed progress evidence');
 const pst=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',
   year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',
   second:'2-digit',timeZoneName:'short',hour12:false}).format(at);
 const completed=ciRuns.map(x=>{
  if(!Number.isSafeInteger(x.runId)||!/^[0-9a-f]{40}$/.test(x.sha)||
    !['success','failure'].includes(x.conclusion))
   throw Error('Unverified pinned CI status');
  return '- '+x.conclusion.toUpperCase()+': [run '+x.runId+
   '](https://github.com/HKcode22/ReplitTranvr/actions/runs/'+x.runId+
   ') — exact triggering commit '+x.sha+'; '+x.what;
 });
 const pending=tiers.filter(x=>x.status!=='VERIFIED');
 const blocker=pending.filter(x=>x.status==='BLOCKED').map(x=>x.id+' '+x.scope);
 return '# Pilot engineering progress — '+at.toISOString()+'\n\n'+
  '**UTC:** '+at.toISOString()+'  \n**Pacific:** '+pst+
  '  \n**Branch:** `pilot`  \n**Git source/base HEAD before this progress checkpoint was committed:** `'+baseSha+'`'+
  '  \n**GitHub source:** https://github.com/HKcode22/ReplitTranvr/tree/pilot/checkpoints-progress\n\n'+
  '## Progress actually made\n\n'+summary+'\n\n'+
  changes.map(x=>'- '+x).join('\n')+'\n\n'+
  '## Files or code changed — actual outcome table\n\n'+
  '| File(s) or workstream | Actual change / evidence, not a promise |\n|---|---|\n'+
  changes.map(x=>{
    const split=x.indexOf(' — ');
    const path=split>0?x.slice(0,split):'Workstream (see described code or file)';
    const outcome=split>0?x.slice(split+3):x;
    return '| '+path.replaceAll('|','\\|')+' | '+outcome.replaceAll('|','\\|')+' |';
  }).join('\n')+'\n\n'+
  '## Owner-readable current snapshot\n\n'+
  '- [Current exact-head owner progress snapshot](../../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md)\n'+
  '- [Current status](../CURRENT_STATUS.md) and [latest handoff](../LATEST_PILOT_HANDOFF.md)\n\n'+
 '## Exact file inventory visible at checkpoint authoring\n\n'+
 inventoryMarkdown(fileInventory)+'\n\n'+
  '## Real pilot progress and readiness\n\n'+
  '| Area | Evidence boundary today | Evidence needed next |\n|---|---|---|\n'+
  '| Historical ML | Completed source-backed experiments require exact CI and real artifact proof | Future unseen cutoff-valid probabilities and calibration |\n'+
  '| Human advisor | Synthetic booking and model demonstration, no booking action | Independently authorized TravelPlex shadow case, real waiver/fare/policy facts |\n'+
  '| Original source availability | Retrospective feature presence is not actual as-of receipt | Lawful original issued/received schedule, FAA/weather, operating-aircraft timestamps |\n\n'+
  '## Existing CI evidence (previously concluded, not this new commit)\n\n'+
  (completed.join('\n')||'No prior source CI selected for this checkpoint.')+'\n\n'+
  '**New commit CI state:** NOT YET VERIFIED at the time this file was authored. '+
  'Use the GitHub Actions runs for the eventual exact checkpoint-containing commit; '+
  'never describe pending tests as green.\n\n'+
  '## Pilot governing progress and remaining dependencies\n\n'+
  '- Canonical tier register: [governance/TIERS/REGISTER.md](../../governance/TIERS/REGISTER.md). '+
  'Open or in-progress or blocked: **'+pending.length+'**; blocked: **'+blocker.length+'**.\n'+
  (blocker.slice(0,12).map(x=>'- BLOCKED: '+x).join('\n')||'- No explicit BLOCKED tier entries; see other open/in-progress entries.')+'\n\n'+
  '## Non-negotiable scientific and branch boundaries\n\n'+
  '- Retrospective BTS features are not genuinely issued-at T−24/T−6/T−90 evidence.\n'+
  '- April 2024 protected outcome labels remain SEALED.\n'+
  '- Material model has not passed simple-probability-baseline/customer acceptance; no live model promotion.\n'+
  '- No paid AeroDataBox calls, real traveler/PNR data, production DB or changes to main/UV022.\n'+
  '- Historical ML links: [ML_CI_EVIDENCE.md](../../governance/ML_CI_EVIDENCE.md), '+
  '[archived checkpoints](../../governance/CHECKPOINTS.md).\n';
}
export const PROGRESS_ROOT='checkpoints-progress';
export const progressRelativePath=(stamp,filename)=>stamp.toISOString().slice(0,10)+'/'+filename;
const REPORT=/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-f0-9]{12}\.md$/;
const DAY=/^\d{4}-\d{2}-\d{2}$/;
export function dayMarkdown(day,files){
 if(!DAY.test(day)||!Array.isArray(files)||files.some(x=>!REPORT.test(x)||x.slice(0,10)!==day)||
    new Set(files).size!==files.length)throw Error('Invalid checkpoint day index');
 return '# Pilot progress — '+day+' (UTC archive)\n\n'+
  'Return to [latest pilot handoff](../LATEST_PILOT_HANDOFF.md), '+
  '[current status](../CURRENT_STATUS.md), or [all dates](../README.md).\n\n'+
  'Reports below are timestamped in UTC; each report also records its Pacific time. '+
  'Historical archived report bytes have not been rewritten.\n\n'+
  '## Latest first ('+files.length+' reports)\n\n'+
  files.slice().sort().reverse().map(x=>'- ['+x+']('+x+')').join('\n')+'\n';
}
export function indexMarkdown(files){
 if(!Array.isArray(files)||files.some(x=>{
   const parts=x.split('/');
   return parts.length!==2||!DAY.test(parts[0])||!REPORT.test(parts[1])||parts[1].slice(0,10)!==parts[0];
 })||new Set(files).size!==files.length)throw Error('Invalid or duplicate dated pilot progress path');
 const sorted=files.slice().sort().reverse();
 const days=[...new Set(sorted.map(x=>x.slice(0,10)))];
 return '# Travnr pilot — checkpoints-progress\n\n'+
  '**START HERE:** [LATEST_PILOT_HANDOFF.md](LATEST_PILOT_HANDOFF.md) for current branch, evidence and next work, '+
  '[CURRENT_STATUS.md](CURRENT_STATUS.md) for beginner-readable progress and TravelPlex readiness.\n\n'+
  'One immutable Markdown checkpoint per substantive engineering commit, timestamped in UTC and Pacific. '+
  'Older original reports were moved **byte-identically**; consult '+
  '[the exact-blob relocation manifest](../governance/PILOT_CHECKPOINT_RELOCATION_MANIFEST.json). '+
  "Do not interpret a report's originally pending CI as a final result; check its linked run.\n\n"+
  '## Choose a day (UTC)\n\n'+
  '| Date | Reports | Open the day |\n|---|---:|---|\n'+
  days.map(day=>'| '+day+' | '+sorted.filter(x=>x.startsWith(day+'/')).length+
   ' | [Browse latest first]('+day+'/README.md) |').join('\n')+'\n\n'+
  '## Most recent reports\n\n'+
  sorted.slice(0,25).map(x=>'- ['+x.split('/')[1]+']('+x+')').join('\n')+'\n\n'+
  '## Complete immutable index ('+sorted.length+' reports)\n\n'+
  sorted.map(x=>'- ['+x+']('+x+')').join('\n')+'\n\n'+
  'Old original index preserved byte-for-byte: '+
  '[HISTORICAL_INDEX_PRE_REORGANIZATION.md](HISTORICAL_INDEX_PRE_REORGANIZATION.md). '+
  'Older source paths mentioned inside original checkpoint bodies are historical, not permission to remove work.\n\n'+
  'New checkpoint authoring: npm run checkpoint:write -- --summary "Implementation" '+
  '--change "scripts/file.mjs — implemented and tested ..." --ci 50484447159. '+
  'Commit report, dated folder index, overall index, current handoff and actual engineering in one pilot-only commit.\n';
}
export function writeCheckpoint({root=ROOT,at=new Date(),baseSha,summary,changes=[],ciIds=[]}){
 const catalog=JSON.parse(readFileSync(join(root,'governance/ML_CI_RUNS.json'),'utf8'));
 const ciRuns=ciIds.map(id=>{
  const rec=catalog.runs.find(x=>x.runId===Number(id));
  if(!rec)throw Error('Cannot claim unregistered GitHub CI '+id);
  return rec;
 });
 const tiers=parseTiers(readFileSync(join(root,'governance/TIERS/REGISTER.md'),'utf8'));
 const file=checkpointFilename(at,baseSha);
 const day=at.toISOString().slice(0,10);
 const dir=join(root,PROGRESS_ROOT);
 const dayDir=join(dir,day);
 mkdirSync(dayDir,{recursive:true});
 const previous=readdirSync(dir,{withFileTypes:true}).filter(x=>x.isDirectory()&&DAY.test(x.name))
  .flatMap(x=>readdirSync(join(dir,x.name))
    .filter(name=>REPORT.test(name)).map(name=>x.name+'/'+name));
 const currentDay=readdirSync(dayDir).filter(name=>REPORT.test(name));
 // Validate all output before creating the first immutable source report.
 const fileInventory=changedFileInventory(root,baseSha);
 const page=renderCheckpoint({at,baseSha,summary,changes,ciRuns,tiers,fileInventory});
 const index=indexMarkdown([...previous,day+'/'+file]);
 const perDay=dayMarkdown(day,[...currentDay,file]);
 writeFileSync(join(dayDir,file),page,{flag:'wx',mode:0o644});
 writeFileSync(join(dayDir,'README.md'),perDay,{mode:0o644});
 writeFileSync(join(dir,'README.md'),index,{mode:0o644});
 return {file:PROGRESS_ROOT+'/'+day+'/'+file,baseSha,utc:at.toISOString(),ciIds};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(git('branch','--show-current')!=='pilot')throw Error('Progress writer is pilot-branch-only');
 let summary='',changes=[],ciIds=[];
 const argv=process.argv.slice(2);
 for(let i=0;i<argv.length;i++){
  if(argv[i]==='--summary')summary=argv[++i];
  else if(argv[i]==='--change')changes.push(argv[++i]);
  else if(argv[i]==='--ci')ciIds.push(argv[++i]);
  else throw Error('Unknown argument '+argv[i]);
 }
 const out=writeCheckpoint({baseSha:git('rev-parse','HEAD'),summary,changes,ciIds});
 console.log(JSON.stringify({status:'LOCAL_PILOT_PROGRESS_FILE_CREATED_CI_NOT_YET_VERIFIED',...out},null,2));
}
