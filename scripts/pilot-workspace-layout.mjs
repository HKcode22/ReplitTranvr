#!/usr/bin/env node
// Validate the physical Replit explorer view backed ONLY by Git symlinks.
// Never copy, move, remove, fetch or rewrite any repository content.
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,readlinkSync,readdirSync,realpathSync,readFileSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT=fileURLToPath(new URL('../',import.meta.url));
export const PREFIX='00-PILOT-WORKSPACE';
const git=(...x)=>execFileSync('git',x,{cwd:ROOT,encoding:'utf8',maxBuffer:10_000_000}).trimEnd();

export function classifyLink(root,path,target,exists=existsSync){
 if(typeof path!=='string'||typeof target!=='string'||
    !path.startsWith(PREFIX+'/')||isAbsolute(target)||!target.startsWith('../../')||
    target.includes('\0')||target.split('/').some(x=>x===''||x==='.')||
    !/^[a-zA-Z0-9_.\/-]+$/.test(target))
   throw Error('PILOT_WORKSPACE_UNSAFE_SYMLINK: '+path);
 const full=resolve(root,dirname(path),target);
 const rel=relative(root,full);
 if(!rel||rel==='.'||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)||
    rel.startsWith(PREFIX+'/')||!exists(full))
   throw Error('PILOT_WORKSPACE_BROKEN_SOURCE_TARGET: '+path+' -> '+target);
 return rel.split(sep).join('/');
}


/**
 * One clean, unnumbered Replit folder. Each entry is a Git-tracked symlink to an
 * already-checked original navigation category. No source content is copied.
 */
export const FRIENDLY_CATEGORIES=Object.freeze({
  "Data": "01-DATA-SOURCES",
  "Features": "02-FEATURE-ENGINEERING",
  "Models": "03-MODEL-TRAINING",
  "Tests": "04-TESTS-AND-CI",
  "Advisor": "05-ADVISOR-DEMO",
  "Team": "06-TEAM-RESEARCH-ROUNDS",
  "Results": "07-ORIGINAL-RESULTS",
  "Governance": "08-GOVERNANCE-AND-PROGRESS",
  "Replit": "09-REPLIT-OPERATIONS"
});
export function checkFriendlyLayout(){
 const prefix='PILOT';
 const expected=Object.keys(FRIENDLY_CATEGORIES);
 const home=resolve(ROOT,prefix);
 if(!existsSync(home))throw Error('PILOT_FRIENDLY_WORKSPACE_MISSING');
 const names=readdirSync(home).sort();
 if(names.length!==expected.length+1||names[0]===undefined||
    !names.includes('README.md')||expected.some(k=>!names.includes(k)))
  throw Error('PILOT_FRIENDLY_WORKSPACE_UNEXPECTED_CONTENT');
 for(const [name,sourceName] of Object.entries(FRIENDLY_CATEGORIES)){
  const rel=prefix+'/'+name;
  const target=resolve(home,name);
  if(!lstatSync(target).isSymbolicLink())throw Error('PILOT_FRIENDLY_EXPECTED_SYMLINK: '+rel);
  const written=readlinkSync(target),expectedTarget='../'+PREFIX+'/'+sourceName;
  if(written!==expectedTarget||
     realpathSync(target)!==realpathSync(resolve(ROOT,PREFIX,sourceName)))
    throw Error('PILOT_FRIENDLY_WRONG_ORIGINAL: '+rel);
  const entry=git('ls-files','--stage','--',rel);
  if(!entry.startsWith('120000 '))throw Error('PILOT_FRIENDLY_NOT_GIT_SYMLINK: '+rel);
 }
 return {status:'PILOT_UNNUMBERED_REPLIT_EXPLORER_VALIDATED',
   friendlyFolders:expected.length,sourceCopies:0,originalPathsMoved:0,originalPathsDeleted:0};
}

export function checkLayout(){
 const original=git('ls-tree','-r','--full-tree','HEAD').split('\n').filter(Boolean);
 const gitEntries=new Map(original.map(line=>{
   const m=/^([0-7]{6}) (blob|tree|commit) ([0-9a-f]{40})\t(.+)$/.exec(line);
   if(!m)throw Error('PILOT_WORKSPACE_BAD_GIT_TREE');
   return [m[4],{mode:m[1],sha:m[3]}];
 }));
 const folder=resolve(ROOT,PREFIX);
 if(!existsSync(folder))throw Error('PILOT_WORKSPACE_MISSING');
 const groups=readdirSync(folder,{withFileTypes:true})
   .filter(d=>d.isDirectory()&&/^\d\d-[A-Z0-9-]+$/.test(d.name))
   .map(d=>d.name).sort();
 if(groups.length!==9)throw Error('PILOT_WORKSPACE_EXPECTED_NINE_CATEGORIES');
 let links=0,broken=0;
 const labels=new Set();
 for(const group of groups){
   const dir=resolve(folder,group);
   const entries=readdirSync(dir,{withFileTypes:true});
   if(!entries.some(x=>x.name==='README.md'&&x.isFile()))
     throw Error('PILOT_WORKSPACE_MISSING_CATEGORY_GUIDE: '+group);
   for(const item of entries){
     if(item.name==='README.md')continue;
     const path=PREFIX+'/'+group+'/'+item.name;
     if(!item.isSymbolicLink())throw Error('PILOT_WORKSPACE_DUPLICATED_REAL_FILE: '+path);
     const gitEntry=gitEntries.get(path);
     if(!gitEntry||gitEntry.mode!=='120000')
       throw Error('PILOT_WORKSPACE_ALIAS_NOT_A_GIT_SYMLINK: '+path);
     const target=readlinkSync(resolve(ROOT,path));
     const source=classifyLink(ROOT,path,target);
     // Git `ls-tree -r` emits blobs but not tree objects; a source directory
     // is original and tracked if it contains at least one tracked child.
     if(!gitEntries.has(source)&&![...gitEntries.keys()].some(p=>p.startsWith(source+'/')))
       throw Error('PILOT_WORKSPACE_UNTRACKED_SOURCE: '+source);
     if(!lstatSync(resolve(ROOT,path)).isSymbolicLink()||
       realpathSync(resolve(ROOT,path))!==realpathSync(resolve(ROOT,source)))
       throw Error('PILOT_WORKSPACE_ALIAS_MUST_PRESERVE_IDENTICAL_ORIGINAL: '+path);
     if(labels.has(path))throw Error('PILOT_WORKSPACE_DUPLICATE_LABEL: '+path);
     labels.add(path);links++;
   }
 }
 if(links<60)throw Error('PILOT_WORKSPACE_INCOMPLETE_NAVIGATION: '+links);
 // Each numbered directory is navigation only, not another copy of source.
 const destructive=git('diff-tree','-r','--no-commit-id','--name-status','-M','HEAD^','HEAD')
   .split('\n').filter(x=>/^(D|R[0-9]*)\t/.test(x));
 if(destructive.length)throw Error('PILOT_WORKSPACE_NO_DELETION_OR_RENAME: '+destructive.join(';'));
 const friendly=checkFriendlyLayout();
 return {status:'PILOT_GIT_SYMLINK_WORKSPACE_VALIDATED',
   friendlyExplorer:friendly,
   categoryFolders:groups.length,liveOriginalSymlinks:links,
   copiedOriginalSourceFiles:0,deletedOriginalPaths:0,
   renamedOriginalPaths:0,allSourceTargetsOriginalAndTracked:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(checkLayout(),null,2));
