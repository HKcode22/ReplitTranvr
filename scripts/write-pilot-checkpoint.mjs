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
export function renderCheckpoint({at,baseSha,summary,changes,ciRuns,tiers}){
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
  '**UTC:** '+at.toISOString()+'  \\n**Pacific:** '+pst+
  '  \\n**Branch:** `pilot`  \\n**Git source/base HEAD before this progress checkpoint was committed:** `'+baseSha+'`'+
  '  \\n**GitHub source:** https://github.com/HKcode22/ReplitTranvr/tree/pilot/checkpoints\n\n'+
  '## Progress actually made\n\n'+summary+'\n\n'+
  changes.map(x=>'- '+x).join('\n')+'\n\n'+
  '## Existing CI evidence (previously concluded, not this new commit)\n\n'+
  (completed.join('\n')||'No prior source CI selected for this checkpoint.')+'\n\n'+
  '**New commit CI state:** NOT YET VERIFIED at the time this file was authored. '+
  'Use the GitHub Actions runs for the eventual exact checkpoint-containing commit; '+
  'never describe pending tests as green.\n\n'+
  '## Pilot governing progress and remaining dependencies\n\n'+
  '- Canonical tier register: [governance/TIERS/REGISTER.md](../governance/TIERS/REGISTER.md). '+
  'Open or in-progress or blocked: **'+pending.length+'**; blocked: **'+blocker.length+'**.\n'+
  (blocker.slice(0,12).map(x=>'- BLOCKED: '+x).join('\n')||'- No explicit BLOCKED tier entries; see other open/in-progress entries.')+'\n\n'+
  '## Non-negotiable scientific and branch boundaries\n\n'+
  '- Retrospective BTS features are not genuinely issued-at T−24/T−6/T−90 evidence.\n'+
  '- April 2024 protected outcome labels remain SEALED.\n'+
  '- Material model has not passed simple-probability-baseline/customer acceptance; no live model promotion.\n'+
  '- No paid AeroDataBox calls, real traveler/PNR data, production DB or changes to main/UV022.\n'+
  '- Historical ML links: [ML_CI_EVIDENCE.md](../governance/ML_CI_EVIDENCE.md), '+
  '[archived checkpoints](../governance/CHECKPOINTS.md).\n';
}
export function indexMarkdown(files){
 if(!Array.isArray(files)||files.some(x=>!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{3}Z-[a-f0-9]{12}\.md$/.test(x)))
  throw Error('Invalid checkpoint filename in history');
 if(new Set(files).size!==files.length)throw Error('Duplicate checkpoint filenames');
 return '# Pilot progress checkpoints — chronological append-only log\n\n'+
  'Each report is timestamped in UTC and America/Los_Angeles and identifies the Git HEAD '+
  '**before** its checkpoint-containing commit. It separates finished source CI from CI pending '+
  'at authoring time. This folder belongs **only** to the `pilot` branch.\n\n'+
  '## Most recent first\n\n'+
  files.slice().sort().reverse().map(x=>'- ['+x+']('+x+')').join('\n')+'\n\n'+
  'Existing historical checkpoint ledger: [governance/CHECKPOINTS.md](../governance/CHECKPOINTS.md). '+
  'Full original training/failed-CI links: [governance/ML_CI_EVIDENCE.md](../governance/ML_CI_EVIDENCE.md).\n\n'+
  '**Create a new report with every substantive pilot engineering progress commit:** '+
  '`npm run checkpoint:write -- --summary "Describe implementation" --change "Describe exact tested code change" --ci 50484447159`. '+
  'Then commit the generated Markdown and index **in the same commit as the actual engineering changes**. '+
  'The fast CI verifies that the latest substantive commit adds a new report.\n';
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
 const dir=join(root,'checkpoints');
 mkdirSync(dir,{recursive:true});
 const previous=readdirSync(dir).filter(x=>x.endsWith('.md')&&x!=='README.md');
 // Validate and build all content before creating anything.
 const page=renderCheckpoint({at,baseSha,summary,changes,ciRuns,tiers});
 const index=indexMarkdown([...previous,file]);
 writeFileSync(join(dir,file),page,{flag:'wx',mode:0o644});
 writeFileSync(join(dir,'README.md'),index,{mode:0o644});
 return {file:'checkpoints/'+file,baseSha,utc:at.toISOString(),ciIds};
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
