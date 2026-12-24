#!/usr/bin/env node
// Build a read-only, owner-readable snapshot of the actual pilot repository.
// This reports repository evidence; it never trains, downloads providers,
// changes model weights, sends mail, or changes customer-readiness flags.
import {readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT=fileURLToPath(new URL('../',import.meta.url));
const versions=['v1','v2','v3'];
const targets=['dot','cancel','material'];
const read=(root,path)=>readFileSync(join(root,path),'utf8');
const json=(root,path)=>JSON.parse(read(root,path));
function git(root,...args){
 return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
}
function trackedFiles(root){
 const raw=git(root,'ls-files','-z');
 return raw?raw.split('\0').filter(Boolean):[];
}
function countRoots(files){
 const counts={};
 for(const path of files){
  const root=path.includes('/')?path.split('/')[0]:path;
  counts[root]=(counts[root]??0)+1;
 }
 return Object.fromEntries(Object.entries(counts).sort(([a],[b])=>a.localeCompare(b)));
}
function statSafe(path){try{return statSync(path).isFile()}catch{return false}}
function loadMeta(root,version,filename){
 const plain=join(root,'models','combined',version,filename);
 const actual=statSafe(plain)?plain:plain+'.gz';
 const bytes=readFileSync(actual);
 return JSON.parse((actual.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8'));
}
function buildCombinedInventory(root){
 const bundles=[],fields=new Map();
 let totalHeadReferences=0;
 for(const version of versions){
  const manifest=json(root,'models/combined/'+version+'/manifest.json');
  const heads=[];
  for(const horizon of manifest.horizons??[]){
   for(const target of targets){
    for(const ref of horizon.heads?.[target]??[]){
     const meta=loadMeta(root,version,ref.meta);
     const names=Array.isArray(meta.features)?meta.features:[];
     heads.push({horizonHours:horizon.hours,target,kind:ref.kind,model:ref.model,meta:ref.meta,
      featureCount:names.length,trainingRun:ref.trainingRun});
     totalHeadReferences++;
     for(const name of names)fields.set(name,(fields.get(name)??0)+1);
    }
   }
  }
  const files=trackedFiles(root).filter(x=>x.startsWith('models/combined/'+version+'/'));
  bundles.push({version,trackedFiles:files.length,headReferences:heads.length,
   uniqueModelFiles:new Set(heads.map(x=>x.model)).size,heads});
 }
 return {bundles,totalHeadReferences,totalDistinctFeatureNames:fields.size,
  featureNames:[...fields.keys()].sort()};
}
function buildRegistry(root){
 const registry=json(root,'models/REGISTRY.json');
 const candidates=json(root,'models/CANDIDATE_REGISTRY.json');
 return {
  registeredResearchReleases:(registry.releases??[]).map(x=>({id:x.id,status:x.status,runId:x.githubRunId,
   schema:x.modelSchema,validationRows:x.validationRows??null,validationAuc:x.validationAuc??null,
   validationBrier:x.validationBrier??null,artifactUrl:x.artifactUrl})),
  candidateReleases:(candidates.releases??[]).map(x=>({runId:x.runId,status:x.status,
   schema:x.candidateSchema,trainRows:x.trainRows,comparisonRows:x.comparisonRows})),
  allResearchOnly:[...(registry.releases??[]),...(candidates.releases??[])].every(x=>
   String(x.status).includes('RESEARCH_ONLY')||String(x.status).includes('NOT_PROMOTED'))
 };
}
function ciForHead(root,head){
 const catalog=json(root,'governance/ML_CI_RUNS.json');
 const runs=(catalog.runs??[]).filter(x=>x.sha===head).sort((a,b)=>Number(b.runId)-Number(a.runId));
 return {catalogVerifiedThroughUtc:catalog.verifiedThroughUtc??null,
  exactHeadRuns:runs.map(x=>({runId:x.runId,conclusion:x.conclusion,stage:x.stage,what:x.what,report:x.report??null})),
  exactHeadSuccesses:runs.filter(x=>x.conclusion==='success').length,
  exactHeadFailures:runs.filter(x=>x.conclusion==='failure').length};
}
function recentCommits(root,count=8){
 const rows=git(root,'log','-'+count,'--format=%H%x09%h%x09%s').split('\n').filter(Boolean);
 return rows.map(row=>{
  const [sha,short,subject]=row.split('\t');
  const files=git(root,'diff-tree','--no-commit-id','--name-status','-r',sha).split('\n').filter(Boolean)
   .map(line=>{const [status,...path]=line.split('\t');return {status,path:path.join('\t')}})
   .sort((a,b)=>a.path.localeCompare(b.path));
  return {sha,short,subject,files};
 });
}
function checkpointCounts(root){
 const dir=join(root,'checkpoints-progress');
 const days=readdirSync(dir,{withFileTypes:true}).filter(x=>x.isDirectory()&&/^\d{4}-\d{2}-\d{2}$/.test(x.name));
 const reports=days.flatMap(day=>readdirSync(join(dir,day.name)).filter(x=>x.endsWith('.md')&&x!=='README.md'));
 return {dateFolders:days.length,reports:reports.length,latest:reports.sort().at(-1)??null};
}
export function buildProgress({root=ROOT,at=new Date()}={}){
 const files=trackedFiles(root);
 const branch=git(root,'branch','--show-current');
 const head=git(root,'rev-parse','HEAD');
 const status=git(root,'status','--porcelain');
 return {
  schema:'travnr-pilot-owner-progress-v1',generatedAtUtc:at.toISOString(),
  repository:'HKcode22/ReplitTranvr',branch,head,workingTreeClean:status==='',
  trackedFileCount:files.length,filesByRoot:countRoots(files),checkpoints:checkpointCounts(root),
  models:{combined:buildCombinedInventory(root),registry:buildRegistry(root)},ci:ciForHead(root,head),
  recentCommits:recentCommits(root),
  readiness:{
   deliveryStatus:'VERIFIED_SYNTHETIC_DEMO_ONLY',customerReady:false,liveCustomerHold:true,
   tracks:[
    {track:'Engineering/demo',status:'VERIFIED',scope:'Registered historical model, anonymous HTTP service, fictional advisor workflow and fail-closed safety contracts'},
    {track:'Historical ML research',status:'VERIFIED_RESEARCH_ONLY',scope:'BTS/FAA/weather retrospective studies, preserved V1/V2/V3 heads and negative challenger decisions'},
    {track:'Prediction-time airline source',status:'OPEN',scope:'Lawful flight-linked schedule/status/tail evidence with issue, first-received and durable clocks at the actual cutoff'},
    {track:'Independent prospective value',status:'OPEN',scope:'Future flights scored before outcomes, target-specific calibration and fixed human review-budget results'},
    {track:'TravelPlex authorization/privacy/hosting',status:'OWNER_PARTNER_REQUIRED',scope:'Trial scope, traveler consent, retention, provider rights, approved hosting and human operating process'},
    {track:'Customer acceptance',status:'OPEN',scope:'Named TravelPlex review, acknowledgement and authorization for a controlled shadow trial'}
   ]
  }
 };
}
const esc=value=>String(value).replaceAll('|','\\|').replace(/[\r\n]/g,' ');
const code=String.fromCharCode(96);
function statusIcon(status){return status==='VERIFIED'?'VERIFIED':status==='OPEN'?'OPEN':status}
export function progressMarkdown(p){
 if(p?.schema!=='travnr-pilot-owner-progress-v1')throw Error('Wrong owner progress schema');
 const exact=p.ci.exactHeadRuns;
 const modelRows=p.models.combined.bundles.flatMap(b=>b.heads.map(h=>
  '| '+b.version+' | '+h.horizonHours+'h | '+h.target+' | '+h.kind+' | '+h.featureCount+' | '+h.trainingRun+' |'));
 const commits=p.recentCommits.map(c=>
  '| '+code+c.short+code+' | '+esc(c.subject)+' | '+c.files.length+' | '+
  (c.files.slice(0,8).map(f=>code+esc(f.status+' '+f.path)+code).join('<br>')||'none')+' |');
 const gates=p.readiness.tracks.map(x=>'| '+esc(x.track)+' | **'+statusIcon(x.status)+'** | '+esc(x.scope)+' |').join('\n');
 const ci=exact.length?exact.map(x=>'| ['+x.runId+'](https://github.com/HKcode22/ReplitTranvr/actions/runs/'+x.runId+') | '+
  x.conclusion.toUpperCase()+' | '+esc(x.stage)+' | '+esc(x.what)+' |').join('\n'):
  '| — | NOT CATALOGED | — | No exact-head CI record is present in the checked-in evidence catalog. |';
 const roots=Object.entries(p.filesByRoot).map(([k,v])=>'| '+code+k+code+' | '+v+' |').join('\n');
 const registry=p.models.registry.registeredResearchReleases.map(x=>'- '+code+x.id+code+' — '+x.status+
  '; run '+x.runId+'; validation rows '+(x.validationRows??'not recorded')+'; AUC '+(x.validationAuc??'not recorded')+
  '; Brier '+(x.validationBrier??'not recorded')+'.').join('\n');
 const candidates=p.models.registry.candidateReleases.map(x=>'- Candidate run '+x.runId+' — '+x.status+
  '; '+x.trainRows+' training rows and '+x.comparisonRows+' comparison rows.').join('\n');
 return '# Travnr pilot — exact owner progress snapshot\n\n'+
 '**Generated:** '+p.generatedAtUtc+'  \n**Repository:** '+code+p.repository+code+
 '  \n**Branch:** '+code+p.branch+code+'  \n**Exact Git HEAD:** '+code+p.head+code+
 '  \n**Working tree at generation:** '+(p.workingTreeClean?'clean':'has uncommitted changes')+'\n\n'+
 '## Bottom line\n\n'+
 'The software/demo track is **'+p.readiness.tracks[0].status+' for its stated scope**. The project is **not customer-ready**: '+
 code+'customerReady=false'+code+', delivery status is '+code+p.readiness.deliveryStatus+code+
 ', and live customer use remains on hold. The remaining blockers are flight-time source custody, lawful/approved access and privacy, independent prospective outcomes, and TravelPlex human acceptance.\n\n'+
 'This report separates model/repository work from customer gates. A green test or a historical score is not a live prediction, source-rights proof or partner approval.\n\n'+
 '## Exact-head CI evidence\n\n| Run | Result | Stage | What it proves |\n|---|---|---|---|\n'+ci+'\n\n'+
 'Catalog verified through: '+code+(p.ci.catalogVerifiedThroughUtc??'not recorded')+code+
 '. Exact-head successes: **'+p.ci.exactHeadSuccesses+'**; exact-head failures: **'+p.ci.exactHeadFailures+'**.\n\n'+
 '## Model inventory — what actually exists\n\n'+
 'The repository preserves **'+p.models.combined.bundles.length+' combined generations**, **'+
 p.models.combined.totalHeadReferences+' manifest head references**, **'+p.models.combined.totalDistinctFeatureNames+
 ' distinct v2/v3 feature names**, and the registered research/candidate entries below. These are saved research assets, not a production release.\n\n'+
 '| Bundle | Tracked files | Head references | Unique model files |\n|---|---:|---:|---:|\n'+
 p.models.combined.bundles.map(x=>'| '+x.version+' | '+x.trackedFiles+' | '+x.headReferences+' | '+x.uniqueModelFiles+' |').join('\n')+'\n\n'+
 '| Bundle | Horizon | Target | Learner | Features in saved metadata | Training reference |\n|---|---:|---|---|---:|---|\n'+
 modelRows.join('\n')+'\n\n'+
 '### Registered research artifacts\n\n'+registry+'\n\n'+candidates+'\n\n'+
 'No registered research/candidate entry is a customer release: **'+p.models.registry.allResearchOnly+
 '**. No model weights were retrained or promoted by this snapshot.\n\n'+
 '## Repository footprint and preserved work\n\n'+
 'Tracked files: **'+p.trackedFileCount+'** across **'+Object.keys(p.filesByRoot).length+
 ' top-level areas. Checkpoint archive: **'+p.checkpoints.reports+'** timestamped reports in **'+
 p.checkpoints.dateFolders+'** date folders; latest filename: '+code+(p.checkpoints.latest??'none')+code+'.\n\n'+
 '| Area | Tracked files |\n|---|---:|\n'+roots+'\n\n'+
 'Recent commits below are read from Git and include the actual changed-file paths, not a manually asserted task list.\n\n'+
 '| Commit | Subject | Changed files | Sample exact paths |\n|---|---|---:|---|\n'+commits.join('\n')+'\n\n'+
 '## Readiness gates\n\n| Gate | State | What is still true |\n|---|---|---|\n'+gates+'\n\n'+
 '## What counts as advancement from here\n\n'+
 '1. Qualify a lawful airline-issued schedule/status/tail source at the real T−2/T−6 cutoff, retaining source version, issue/observation, first-received and durable timestamps.\n'+
 '2. Run one frozen, target-specific prospective cohort before outcomes are known; report calibration, review-budget capture, abstention and human workload against a simple baseline.\n'+
 '3. Obtain TravelPlex scope, consent/privacy, provider-rights, hosting and human-policy approvals.\n'+
 '4. Keep '+code+'customerReady=false'+code+' until those facts and a partner acknowledgement are independently recorded.\n\n'+
 '## Owner reading path\n\n'+
 '- [Latest pilot handoff](../checkpoints-progress/LATEST_PILOT_HANDOFF.md)\n'+
 '- [Current status](../checkpoints-progress/CURRENT_STATUS.md)\n'+
 '- [TravelPlex delivery board](../governance/PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md)\n'+
 '- [Saved combined model map](../models/combined/README.md)\n'+
 '- [Full feature atlas generator](../scripts/report-combined-feature-atlas.mjs)\n';
}
function outputPath(raw){
 const path=resolve(ROOT,raw);
 const base=ROOT.endsWith(sep)?ROOT.slice(0,-1):ROOT;
 if(path!==base&&!path.startsWith(base+sep))throw Error('Output must remain inside repository');
 return path;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);let out=null;
 for(let i=0;i<args.length;i++){
  if(args[i]==='--out')out=args[++i];else throw Error('Usage: node scripts/pilot-owner-progress.mjs [--out reports/file.md]');
 }
 const p=buildProgress(),md=progressMarkdown(p);
 if(out){
  const dest=outputPath(out);
  writeFileSync(dest,md,{mode:0o644});
  console.log(JSON.stringify({status:'PILOT_OWNER_PROGRESS_WRITTEN',path:relative(ROOT,dest),head:p.head,customerReady:false},null,2));
 }else console.log(JSON.stringify(p,null,2));
}
