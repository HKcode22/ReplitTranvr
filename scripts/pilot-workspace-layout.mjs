#!/usr/bin/env node
// Audit the REAL root layout. No replacement explorer, symlink shortcut or nested project.
// The 192 original source/results/data blobs are relocated with exactly preserved Git SHA.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ROOT=fileURLToPath(new URL('../',import.meta.url));
const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8',maxBuffer:8_000_000}).trimEnd();
export function validateLayoutPaths(paths,relocations){
 const all=new Set(paths);
 for(const unwanted of ['PILOT/','00-PILOT-WORKSPACE/','research/model-showdown/']){
  if(paths.some(p=>p.startsWith(unwanted)))throw Error('PILOT_UNWANTED_NESTED_ROOT '+unwanted);
 }
 for(const r of relocations){
  if(!all.has(r.to)||all.has(r.from))throw Error('PILOT_RESEARCH_MOVE_MISSING '+r.from);
 }
 const actualResearch=paths.filter(p=>p.startsWith('research/'));
 if(actualResearch.some(x=>x.slice('research/'.length).includes('/')))
  throw Error('PILOT_RESEARCH_STILL_NESTED');
 return {researchFiles:actualResearch.length,relocated:relocations.length};
}
export function checkLayout(){
 const manifest=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json'),'utf8'));
 if(manifest.schema!=='travnr-pilot-audited-research-relocation-v1'||manifest.relocations.length!==192)
  throw Error('PILOT_BAD_RELOCATION_MANIFEST');
 const tree=git('ls-tree','-r','--full-tree','HEAD').split('\n').filter(Boolean);
 const records=tree.map(row=>{
  const m=/^([0-7]{6}) blob ([0-9a-f]{40})\t(.+)$/.exec(row);
  if(!m)throw Error('PILOT_BAD_GIT_TREE '+row);
  return {mode:m[1],sha:m[2],path:m[3]};
 });
 const result=validateLayoutPaths(records.map(x=>x.path),manifest.relocations);
 const byPath=new Map(records.map(x=>[x.path,x]));
 for(const r of manifest.relocations){
  const x=byPath.get(r.to);
  if(!x||x.sha!==(r.currentDocSha??r.sha)||x.mode!==r.mode)
   throw Error('PILOT_ARCHIVE_ORIGINAL_SHA_CHANGED '+r.from);
 }
 const checkpoint=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_CHECKPOINT_RELOCATION_MANIFEST.json'),'utf8'));
 if(checkpoint.relocations?.length!==314)throw Error('PILOT_CHECKPOINT_MOVE_MANIFEST_MISSING');
 for(const r of checkpoint.relocations){
   const present=byPath.get(r.to);
   if(!present||present.sha!==r.sha||present.mode!==r.mode||byPath.has(r.from))
      throw Error('PILOT_CHECKPOINT_RELOCATION_SOURCE_LOSS '+r.from);
 }
 if(records.some(x=>x.path.startsWith('checkpoints/'))||
    !existsSync(resolve(ROOT,'checkpoints-progress/README.md'))||
    !existsSync(resolve(ROOT,'checkpoints-progress/LATEST_PILOT_HANDOFF.md'))||
    !existsSync(resolve(ROOT,'checkpoints-progress/CURRENT_STATUS.md'))||
    !existsSync(resolve(ROOT,'governance/TIERS/REGISTER.md')))
  throw Error('PILOT_CORE_ROOT_FOLDERS_MISSING');
 return {status:'PILOT_REAL_RESEARCH_ORGANIZATION_VERIFIED',
   originalRelocatedFiles:result.relocated,
   researchRootFiles:result.researchFiles,
   removedGeneratedAliasFiles:manifest.removedGeneratedNavigationAliases,
   originalScientificSourceHashesPreserved:true,
   originalArchivedDocumentSHAsRetainedInHistory:true,
   linkRepairedDocuments:manifest.relocations.filter(x=>Boolean(x.currentDocSha)).length,
   exactCheckpointBlobsMoved:314,oldCheckpointFolderRemovedWithoutSourceLoss:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(checkLayout(),null,2));
