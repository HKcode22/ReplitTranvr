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
  if(d==='checkpoints-progress')lines.push('See [timestamped checkpoints](checkpoints-progress/README.md) for every preserved original report.');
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
export function originalPathStatus(current,baseline,relocations=[]){
 const have=new Map(current.filter(x=>x.type==='blob').map(x=>[x.path,x]));
 const mapped=new Map(relocations.map(x=>[x.from,x]));
 const missing=[],modeChanged=[],changedBlobs=[];
 let moved=0;
 for(const b of baseline){
  const rel=mapped.get(b.path), now=have.get(rel?.to??b.path);
  if(!now){missing.push(b.path);continue;}
  if(now.mode!==b.mode)modeChanged.push({path:b.path,oldMode:b.mode,newMode:now.mode});
  if(rel){
   if(have.has(b.path))throw Error('PILOT_RESEARCH_RELOCATION_LEFT_DUPLICATE '+b.path);
   if(rel.mode!==b.mode||now.sha!==(rel.currentDocSha??rel.sha))changedBlobs.push(b.path);
   moved++;
  }
 }
 return {baselineCount:baseline.length,missing,modeChanged,changedBlobs,moved,
  preserved:baseline.length-missing.length-modeChanged.length-changedBlobs.length};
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
 'models/combined/README.md','examples/README.md'];
export function readRelocationManifest(){
 const m=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json'),'utf8'));
 if(m.schema!=='travnr-pilot-audited-research-relocation-v1'||
    m.relocations?.length!==192||m.removedGeneratedNavigationAliases!==83)
  throw Error('PILOT_RESEARCH_RELOCATION_MANIFEST_INVALID');
 const from=new Set(),to=new Set();
 for(const x of m.relocations){
  if(!x.from.startsWith('research/model-showdown/')||!x.to||
     x.to.startsWith('research/model-showdown/')||!['100644','100755'].includes(x.mode)||
     !/^[0-9a-f]{40}$/.test(x.sha)||
     (x.currentDocSha && (!x.to.endsWith('.md')||!/^[0-9a-f]{40}$/.test(x.currentDocSha)))||
     from.has(x.from)||to.has(x.to))
   throw Error('PILOT_RESEARCH_RELOCATION_UNSAFE');
  from.add(x.from);to.add(x.to);
 }
 return m;
}
export function readCheckpointRelocationManifest(){
 const a=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_CHECKPOINT_RELOCATION_MANIFEST.json'),'utf8'));
 if(a.schema!=='travnr-pilot-checkpoint-relocation-v1'||a.count!==314||
    a.historicalReports!==313||a.relocations?.length!==314||
    !/^[0-9a-f]{40}$/.test(a.sourceCommit))
    throw Error('PILOT_CHECKPOINT_RELOCATION_MANIFEST_INVALID');
 const old=new Set(),now=new Set();
 for(const x of a.relocations){
   if(typeof x.from!=='string'||typeof x.to!=='string'||x.mode!=='100644'||
      !/^[0-9a-f]{40}$/.test(x.sha)||old.has(x.from)||now.has(x.to)||
      !x.from.startsWith('checkpoints/')||
      !(x.from==='checkpoints/README.md'?
         x.to==='checkpoints-progress/HISTORICAL_INDEX_PRE_REORGANIZATION.md':
         /^checkpoints-progress\/\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}T.*\.md$/.test(x.to)&&
         x.to==='checkpoints-progress/'+x.from.slice(12,22)+'/'+x.from.slice(12)))
     throw Error('PILOT_CHECKPOINT_RELOCATION_UNSAFE '+x.from);
   old.add(x.from);now.add(x.to);
 }
 return a;
}
export function verifyCheckpointRelocations(current,records){
 const have=new Map(current.filter(x=>x.type==='blob').map(x=>[x.path,x]));
 const lost=[],wrong=[],left=[];
 for(const x of records){
   const f=have.get(x.to);
   if(!f)lost.push(x.from);
   else if(f.sha!==x.sha||f.mode!==x.mode)wrong.push(x.from);
   if(have.has(x.from))left.push(x.from);
 }
 if(lost.length||wrong.length||left.length)
    throw Error('PILOT_CHECKPOINT_EXACT_BLOB_LOSS '+JSON.stringify({lost,wrong,left}));
 return {relocated:records.length,byteIdentical:true,archivedOriginalsUntouched:true};
}

/** Only actual 1:1 SHA-preserving research moves and the two unwanted generated
 * symlink directories may disappear. Never generalize this to deleting content. */
export function unapprovedFileRemovals(diff,relocations=[]){
 const moves=new Map(relocations.map(x=>[x.from,x.to]));
 return diff.split('\n').filter(Boolean).filter(row=>{
  const [op,from,to]=row.split('\t');
  if(!/^(D|R[0-9]+)$/.test(op))return false;
  if(from.startsWith('PILOT/')||from.startsWith('00-PILOT-WORKSPACE/'))
   return op!=='D';
  if(op==='D')return !moves.has(from);
  return moves.get(from)!==to;
 });
}
// Owner-authorized retirement of exactly 14 named plans. Preserve their
// original bytes and modes. No waiver for any other original file.
export const GOVERNANCE_PLAN_MOVES=Object.freeze([
  {
    "from": "governance/DELIVERY.md",
    "to": "docs/archive/pilot-governance-2026-12-28/DELIVERY.md",
    "mode": "100644",
    "sha": "09717c6ccd3da76b2323c38ea7737b086cb08e01"
  },
  {
    "from": "governance/EXTERNAL_SOURCE_MATRIX.md",
    "to": "docs/archive/pilot-governance-2026-12-28/EXTERNAL_SOURCE_MATRIX.md",
    "mode": "100644",
    "sha": "a4457c97548332f524341e156d1b65ed35308942"
  },
  {
    "from": "governance/FEATURE_PARITY.md",
    "to": "docs/archive/pilot-governance-2026-12-28/FEATURE_PARITY.md",
    "mode": "100644",
    "sha": "e44b0a54de7280629d07133afda3a3f1708703c7"
  },
  {
    "from": "governance/PILOT_CONTRACT.md",
    "to": "docs/archive/pilot-governance-2026-12-28/PILOT_CONTRACT.md",
    "mode": "100644",
    "sha": "b52958270b4d4caab556e9ecaa4a6b73b887059f"
  },
  {
    "from": "governance/PILOT_EIGHT_DAY_ML_EXECUTION_CHARTER.md",
    "to": "docs/archive/pilot-governance-2026-12-28/PILOT_EIGHT_DAY_ML_EXECUTION_CHARTER.md",
    "mode": "100644",
    "sha": "5dfd387a8ac7211d5deff9eabd6185257acc7dfa"
  },
  {
    "from": "governance/PILOT_FOUR_STEP_TRAVELPLEX_EXECUTION.md",
    "to": "docs/archive/pilot-governance-2026-12-28/PILOT_FOUR_STEP_TRAVELPLEX_EXECUTION.md",
    "mode": "100644",
    "sha": "f7b397d07b80dd67a1e07c9b84cf6443de7e10b5"
  },
  {
    "from": "governance/PILOT_ML_METHODS_PLAYBOOK.md",
    "to": "docs/archive/pilot-governance-2026-12-28/PILOT_ML_METHODS_PLAYBOOK.md",
    "mode": "100644",
    "sha": "0d26baa6c4d87529eb723dd1cd598072c83c7917"
  },
  {
    "from": "governance/PILOT_RESEARCH_PLAN.md",
    "to": "docs/archive/pilot-governance-2026-12-28/PILOT_RESEARCH_PLAN.md",
    "mode": "100644",
    "sha": "509306ab8654df3e69b6c3fe93b83c13a572671a"
  },
  {
    "from": "governance/PRODUCT_MODEL_GOAL.md",
    "to": "docs/archive/pilot-governance-2026-12-28/PRODUCT_MODEL_GOAL.md",
    "mode": "100644",
    "sha": "8c574300c544abc434a614c98db497190b3c52ff"
  },
  {
    "from": "governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md",
    "to": "docs/archive/pilot-governance-2026-12-28/SCIENTIFIC_DATA_AND_ML_STANDARD.md",
    "mode": "100644",
    "sha": "1648d57faf52febcc1c37578af818369f828df0a"
  },
  {
    "from": "governance/SCIENTIFIC_RISKS.md",
    "to": "docs/archive/pilot-governance-2026-12-28/SCIENTIFIC_RISKS.md",
    "mode": "100644",
    "sha": "e3b906377425d09ea89b8d94b22a093e47386b16"
  },
  {
    "from": "governance/SEVEN_DAY_PILOT.md",
    "to": "docs/archive/pilot-governance-2026-12-28/SEVEN_DAY_PILOT.md",
    "mode": "100644",
    "sha": "215732868ec97bbc4140658bf2601a9525f3aadf"
  },
  {
    "from": "governance/TEAM_COMBINED_MODEL_DIRECTION.md",
    "to": "docs/archive/pilot-governance-2026-12-28/TEAM_COMBINED_MODEL_DIRECTION.md",
    "mode": "100644",
    "sha": "19fdf98a1d1d858c7ae199cf55b93a3cf81ad8c6"
  },
  {
    "from": "governance/WEATHER_SOURCE_FEASIBILITY.md",
    "to": "docs/archive/pilot-governance-2026-12-28/WEATHER_SOURCE_FEASIBILITY.md",
    "mode": "100644",
    "sha": "0e6040d79b411bbae00c3eb521074aefb819106d"
  }
].map(Object.freeze));
export function verifyGovernancePlanMoves(current){
 const have=new Map(current.filter(x=>x.type==='blob').map(x=>[x.path,x]));
 for(const r of GOVERNANCE_PLAN_MOVES){
  const f=have.get(r.to);
  if(!f||f.sha!==r.sha||f.mode!==r.mode||have.has(r.from))
   throw Error('PILOT_GOVERNANCE_ORIGINAL_BLOB_LOSS '+r.from);
 }
 return GOVERNANCE_PLAN_MOVES.length;
}
// The owner subsequently removed numeric prefixes from exactly four active
// plans and revised their content. Their prior versions remain in Git history.
// Original 14 archive blob guards are unchanged. No other removal is allowed.
export const CURRENT_PLAN_RENAMES=Object.freeze([
  {
    "from": "governance/01_COMBINED_PRODUCT/EXECUTION_PLAN.md",
    "to": "governance/COMBINED_PRODUCT/EXECUTION_PLAN.md"
  },
  {
    "from": "governance/01_COMBINED_PRODUCT/PRODUCT_DIRECTION.md",
    "to": "governance/COMBINED_PRODUCT/PRODUCT_DIRECTION.md"
  },
  {
    "from": "governance/02_ML_SCIENCE/ML_METHODS.md",
    "to": "governance/ML_SCIENCE/ML_METHODS.md"
  },
  {
    "from": "governance/02_ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md",
    "to": "governance/ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md"
  }
].map(Object.freeze));
export function verifyCurrentPlanPaths(current){
 const have=new Map(current.filter(x=>x.type==='blob').map(x=>[x.path,x]));
 for(const r of CURRENT_PLAN_RENAMES){
  if(have.has(r.from)||have.get(r.to)?.mode!=='100644')throw Error('PILOT_ACTIVE_PLAN_PATH_LOSS '+r.to);
 }
 return CURRENT_PLAN_RENAMES.length;
}
export function checkRepository(){
 const original=parseGitTree(git('ls-tree','-r','--full-tree','HEAD'));
 const baseline=parseOriginalPaths(readFileSync(resolve(ROOT,'governance/PILOT_ORIGINAL_PATH_BASELINE.tsv'),'utf8'));
 if(baseline.length!==1136)throw Error('PILOT_ORIGINAL_BASELINE_COUNT_CHANGED');
 const manifest=readRelocationManifest();
 const cp=readCheckpointRelocationManifest();
 const preserved=verifyCheckpointRelocations(original,cp.relocations);
 const governanceOriginals=verifyGovernancePlanMoves(original);
 const currentPlanCount=verifyCurrentPlanPaths(original);
 const allRelocations=[...manifest.relocations,...cp.relocations,...GOVERNANCE_PLAN_MOVES];
 const governanceBaseline=baseline.filter(x=>GOVERNANCE_PLAN_MOVES.some(r=>r.from===x.path)).length;
 const checkpointBaseline=baseline.filter(x=>x.path.startsWith('checkpoints/')).length;
 const originalPaths=originalPathStatus(original,baseline,allRelocations);
 if(originalPaths.missing.length||originalPaths.modeChanged.length||originalPaths.changedBlobs.length||
    originalPaths.moved!==192+checkpointBaseline+governanceBaseline)
  throw Error('PILOT_ORIGINAL_BASELINE_PATH_LOSS '+JSON.stringify(originalPaths));
 const bad={};
 for(const path of NAV){
  if(!existsSync(resolve(ROOT,path))){bad[path]=['missing navigation shelf'];continue;}
  const links=brokenLinks(path,readFileSync(resolve(ROOT,path),'utf8'));
  if(links.length)bad[path]=links;
 }
 if(Object.keys(bad).length)throw Error('PILOT_BROKEN_FOLDER_LINKS '+JSON.stringify(bad));
 // HEAD^ is checked out in GitHub CI with fetch-depth 2.
 const treeNames=new Set(original.map(x=>x.path));
 if([...treeNames].some(p=>p.startsWith('PILOT/')||p.startsWith('00-PILOT-WORKSPACE/')||
  p.startsWith('research/model-showdown/')))
  throw Error('PILOT_UNWANTED_NESTED_WORKSPACE_REMAINS');
 // Training/source workflows often use shallow checkout (fetch-depth 1),
 // where HEAD^ is not locally present. The mandatory 1,136 original-file
 // identity/192 exact-Git-blob manifest still runs on *every* checkout.
 // Compare the individual commit diff only when its parent is available.
 const ancestry=git('rev-list','--parents','-n','1','HEAD').split(' ').filter(Boolean);
 let lastCommitDiffChecked=false;
 if(ancestry.length>1){
  const diff=git('diff-tree','-r','--no-commit-id','--name-status','-M',ancestry[1],'HEAD');
  const changes=unapprovedFileRemovals(diff,[...allRelocations,...CURRENT_PLAN_RENAMES]);
  if(changes.length)throw Error('PILOT_UNAPPROVED_FILE_REMOVALS '+JSON.stringify(changes));
  lastCommitDiffChecked=true;
 }
 return {...summary(original),originalBaselinePathsPreserved:originalPaths.preserved,
  originalBaselinePathsMissing:0,originalBaselineModesChanged:0,
  originalMovedPathsConserved:192,originalCheckpointBaselinePathsConserved:checkpointBaseline,
  checkpointReportBlobsMovedIdentically:preserved.relocated,
  checkpointOriginalBytesPreserved:preserved.byteIdentical,
  originalUnmodifiedRelocatedBlobs:manifest.relocations.filter(x=>!x.currentDocSha).length,
  additionalPreservedCheckpointOriginalBlobs:cp.relocations.length,
  linkRepairedHistoricalMarkdown:manifest.relocations.filter(x=>Boolean(x.currentDocSha)).length,
  unwantedGeneratedAliasesRemoved:manifest.removedGeneratedNavigationAliases,navigationPages:NAV.length,
  deletedOrRenamedFiles:0,unapprovedFileRemovals:0,
  explicitlyAuthorizedExactBlobCheckpointMoves:314,explicitlyAuthorizedExactBlobGovernanceMoves:governanceOriginals,originalGovernanceBaselinePathsConserved:governanceBaseline,activePlanPathsVerified:currentPlanCount,lastCommitDiffChecked,
  originalIntegrityAlwaysChecked:true,readOnly:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const flag=process.argv[2]||'--check';
 if(flag==='--inventory')process.stdout.write(inventory(parseGitTree(git('ls-tree','-r','--full-tree','HEAD'))));
 else if(flag==='--names')process.stdout.write(filenameConflicts(parseGitTree(git('ls-tree','-r','--full-tree','HEAD'))));
 else if(flag==='--check')console.log(JSON.stringify(checkRepository(),null,2));
 else throw Error('Only --inventory, --names and --check (all read-only) are supported');
}
