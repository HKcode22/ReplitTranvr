#!/usr/bin/env node
// Pilot original repository inventory: reads Git metadata; NEVER writes/moves/deletes.
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {basename,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ROOT=fileURLToPath(new URL('../',import.meta.url));
const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8',maxBuffer:8_000_000}).trimEnd();
export function parseGitTree(raw){
 if(typeof raw!=='string')throw Error('Git tree required');
 return raw.split('\n').filter(Boolean).map(row=>{
  const m=/^([0-7]{6}) (blob|tree|commit) ([0-9a-f]{40})\t(.+)$/.exec(row);
  if(!m||m[4].startsWith('/')||m[4].split('/').some(x=>!x||x==='.'||x==='..'))
   throw Error('Unsafe original Git tree row');
  return {mode:m[1],type:m[2],sha:m[3],path:m[4]};
 });
}
export function duplicates(files){
 const groups=new Map();
 for(const f of files)if(f.type==='blob'&&f.mode!=='120000'){
  if(!groups.has(f.sha))groups.set(f.sha,[]);
  groups.get(f.sha).push(f.path);
 }
 return [...groups].filter(([,p])=>p.length>1)
  .map(([sha,p])=>({sha,paths:p.sort(),extraPaths:p.length-1}))
  .sort((a,b)=>a.paths[0].localeCompare(b.paths[0]));
}
export function forbiddenDiff(diff){
 return diff.split('\n').filter(Boolean).filter(row=>
  /^(D|R[0-9]*)\t/.test(row));
}
export function brokenLinks(path,content,exists=existsSync){
 const result=[];
 for(const match of content.matchAll(/\]\(([^)\s]+)\)/g)){
  const link=match[1].split('#')[0].split('?')[0];
  if(!link||/^(https?:|mailto:|data:)/.test(link))continue;
  let target;
  try{target=resolve(ROOT,dirname(path),decodeURIComponent(link));}
  catch{result.push(match[1]);continue;}
  if(!target.startsWith(ROOT)||!exists(target))result.push(match[1]);
 }
 return result;
}
export function summary(files){
 const roots={};for(const f of files)if(f.type==='blob'){
  const d=f.path.split('/')[0];roots[d]=(roots[d]||0)+1;
 }
 const same=duplicates(files);
 return {files:files.filter(x=>x.type==='blob').length,
  navigationSymlinks:files.filter(x=>x.mode==='120000').length,
  regularSourceFiles:files.filter(x=>x.type==='blob'&&x.mode!=='120000').length,
  byRoot:roots,identicalGroups:same.length,
  extraIdenticalPaths:same.reduce((n,x)=>n+x.extraPaths,0),
  exactlyIdenticalGitObjects:same};
}
export function inventory(files){
 const names=files.filter(x=>x.type==='blob').map(x=>x.path).sort();
 const roots=[...new Set(names.map(x=>x.split('/')[0]))].sort();
 const lines=['# Current pilot tracked-file inventory (generated, read only)','',
  'No paths have been deleted, renamed, copied or modified by this command.',''];
 for(const d of roots){
  let x=names.filter(p=>p.split('/')[0]===d);
  lines.push('## '+d+' — '+x.length+' tracked files','');
  if(d==='checkpoints')lines.push('See [timestamped checkpoints](checkpoints/README.md) for every original report.');
  else for(const p of x)lines.push('- ['+p+']('+p+')');
  lines.push('');
 }
 return lines.join('\n');
}

/** Immutable path/mode contract: future source code CAN evolve, but original paths never disappear. */
export function parseOriginalPaths(content){
 if(typeof content!=='string')throw Error('PILOT_ORIGINAL_BASELINE_REQUIRED');
 const records=[];const seen=new Set();
 for(const line of content.split('\n')){
  if(!line.trim()||line.startsWith('#'))continue;
  const m=/^(100644|100755|120000)\t(.+)$/.exec(line);
  if(!m||m[2].startsWith('/')||m[2].split('/').some(x=>!x||x==='.'||x==='..')||
     seen.has(m[2]))throw Error('PILOT_ORIGINAL_BASELINE_INVALID: '+line);
  seen.add(m[2]);records.push({mode:m[1],path:m[2]});
 }
 if(!records.length)throw Error('PILOT_ORIGINAL_BASELINE_EMPTY');
 return records;
}
export function originalPathStatus(current,baseline){
 const have=new Map(current.filter(x=>x.type==='blob').map(x=>[x.path,x]));
 const missing=[],modeChanged=[];
 for(const b of baseline){
  const now=have.get(b.path);
  if(!now)missing.push(b.path);
  else if(now.mode!==b.mode)modeChanged.push({path:b.path,oldMode:b.mode,newMode:now.mode});
 }
 return {baselineCount:baseline.length,missing,modeChanged,
  preserved:baseline.length-missing.length-modeChanged.length};
}
/** Same filename is not proof of identical bytes or interchangeable scientific role. */
export function repeatedBasenames(files){
 const m=new Map();
 for(const f of files.filter(x=>x.type==='blob'&&x.mode!=='120000')){
  const name=basename(f.path);
  const entries=m.get(name)||[];entries.push({path:f.path,sha:f.sha});m.set(name,entries);
 }
 return [...m].filter(([,v])=>v.length>1)
  .map(([name,entries])=>({name,files:entries.sort((a,b)=>a.path.localeCompare(b.path)),
    distinctBlobs:new Set(entries.map(e=>e.sha)).size,
    identicalBytes:entries.every(e=>e.sha===entries[0].sha)}))
  .sort((a,b)=>b.files.length-a.files.length||a.name.localeCompare(b.name));
}
export function filenameConflicts(files){
 const groups=repeatedBasenames(files);
 const lines=['# Read-only actual same-basename report','',
  'Names are NOT duplicate evidence: compare Git blob SHAs and roles. No files were moved, changed or deleted.','',
  'Groups: '+groups.length+'; paths with repeated basenames: '+
   groups.reduce((sum,g)=>sum+g.files.length,0)+'.',''];
 for(const g of groups){
  lines.push('## '+g.name+' — '+g.files.length+' paths, '+g.distinctBlobs+
    ' distinct contents'+(g.identicalBytes?' (byte-identical)':' (NOT identical)'),'');
  for(const x of g.files)lines.push('- `'+x.path+'` — '+x.sha);
  lines.push('');
 }
 return lines.join('\n');
}

export const NAV=[
 'docs/REPOSITORY_MAP.md','docs/README.md','docs/DUPLICATE_FILE_AUDIT.md',
 'scripts/README.md','tests/README.md','reports/README.md',
 '.github/workflows/README.md','server/README.md','server/ml/README.md',
 'server/live/README.md','server/booking/README.md','research/README.md',
 'models/combined/README.md','examples/README.md',
 'PILOT/README.md',
 '00-PILOT-WORKSPACE/README.md',
 ...['01-DATA-SOURCES','02-FEATURE-ENGINEERING','03-MODEL-TRAINING','04-TESTS-AND-CI',
 '05-ADVISOR-DEMO','06-TEAM-RESEARCH-ROUNDS','07-ORIGINAL-RESULTS',
 '08-GOVERNANCE-AND-PROGRESS','09-REPLIT-OPERATIONS']
 .map(x=>'00-PILOT-WORKSPACE/'+x+'/README.md')];
export function checkRepository(){
 const original=parseGitTree(git('ls-tree','-r','--full-tree','HEAD'));
 const baseline=parseOriginalPaths(readFileSync(resolve(ROOT,'governance/PILOT_ORIGINAL_PATH_BASELINE.tsv'),'utf8'));
 if(baseline.length!==1136)throw Error('PILOT_ORIGINAL_BASELINE_COUNT_CHANGED');
 const originalPaths=originalPathStatus(original,baseline);
 if(originalPaths.missing.length||originalPaths.modeChanged.length)
  throw Error('PILOT_ORIGINAL_BASELINE_PATH_LOSS '+JSON.stringify(originalPaths));
 const bad={};
 for(const path of NAV){
  if(!existsSync(resolve(ROOT,path))){bad[path]=['missing navigation shelf'];continue;}
  const links=brokenLinks(path,readFileSync(resolve(ROOT,path),'utf8'));
  if(links.length)bad[path]=links;
 }
 if(Object.keys(bad).length)throw Error('PILOT_BROKEN_FOLDER_LINKS '+JSON.stringify(bad));
 // HEAD^ is checked out in GitHub CI with fetch-depth 2.
 const changes=forbiddenDiff(git('diff-tree','-r','--no-commit-id','--name-status','-M','HEAD^','HEAD'));
 if(changes.length)throw Error('PILOT_NO_DELETE_OR_RENAME '+JSON.stringify(changes));
 return {...summary(original),originalBaselinePathsPreserved:originalPaths.preserved,
  originalBaselinePathsMissing:0,originalBaselineModesChanged:0,navigationPages:NAV.length,
  deletedOrRenamedFiles:0,readOnly:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const flag=process.argv[2]||'--check';
 if(flag==='--inventory')process.stdout.write(inventory(parseGitTree(git('ls-tree','-r','--full-tree','HEAD'))));
 else if(flag==='--names')process.stdout.write(filenameConflicts(parseGitTree(git('ls-tree','-r','--full-tree','HEAD'))));
 else if(flag==='--check')console.log(JSON.stringify(checkRepository(),null,2));
 else throw Error('Only --inventory, --names and --check (all read-only) are supported');
}
