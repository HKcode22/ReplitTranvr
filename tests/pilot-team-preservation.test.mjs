import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {audit,parseTree,validateTeamSnapshots} from '../scripts/audit-pilot-team-pr-preservation.mjs';
const manifest=JSON.parse(readFileSync(new URL('../governance/PILOT_TEAM_PR_PRESERVATION.json',import.meta.url)));
const reloc=JSON.parse(readFileSync(new URL('../governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json',import.meta.url)));
const cp=JSON.parse(readFileSync(new URL('../governance/PILOT_CHECKPOINT_RELOCATION_MANIFEST.json',import.meta.url)));
const fake=parseTree(execFileSync('git',['ls-tree','-r','--full-tree','HEAD'],{encoding:'utf8'}));
const fullReloc={...reloc,checkpointRelocations:cp.relocations};
test('all merged Raya/Mahid files, models and restored PR checkpoints exist on real pilot HEAD',()=>{
 const a=audit();
 assert.equal(a.status,'PILOT_ALL_TEAM_PR_FILES_RETAINED');
 assert.equal(a.trackedPRPathRecords,350);
 assert.equal(a.originalPRHeadCheckpointsRestored,2);
 assert.equal(a.modelTrainingOrCustomerReleaseEstablished,false);
 assert.ok(a.sourceOrEvidenceFilesFrozenByOriginalSHA>=250);
});
test('a missing original teammate file is always an error, including changed later code',()=>{
 const p=manifest.prs.find(p=>p.id===1101).paths.find(x=>x.from.includes('mailbox/imap.mjs'));
 const t=new Map(fake);t.delete(p.to);
 assert.throws(()=>validateTeamSnapshots(manifest,t,fullReloc),/CONTRIBUTION_MISSING/);
});
test('original model weights, recorded FAA and trainer bytes cannot be replaced',()=>{
 const p=manifest.prs.find(p=>p.id===1102).paths.find(x=>x.to.endsWith('h2_dot_c2v3.model.json.gz'));
 assert.ok(p.freeze);
 const t=new Map(fake);t.set(p.to,{mode:p.mode,sha:'a'.repeat(40)});
 assert.throws(()=>validateTeamSnapshots(manifest,t,fullReloc),/FROZEN_ORIGINAL_CHANGED/);
});
test('same name different team source version is not evidence of a duplicate file',()=>{
 const a=manifest.prs.find(p=>p.id===1097).paths.find(x=>x.to==='scripts/combined-history/train_combined.py');
 const b=manifest.prs.find(p=>p.id===1102).paths.find(x=>x.to==='scripts/combined-round2/train_combined.py');
 assert.ok(a&&b);assert.notEqual(a.sha,b.sha);
});
test('unreviewed renames, symlink modes and forged PR authors fail closed',()=>{
 let m=structuredClone(manifest);m.prs[0].author='somebody';assert.throws(()=>validateTeamSnapshots(m,fake,fullReloc),/INVALID_PR_PROVENANCE/);
 m=structuredClone(manifest);m.prs[0].paths[0].to='other/location.md';
 assert.throws(()=>validateTeamSnapshots(m,fake,fullReloc),/UNREVIEWED_RELOCATION/);
 m=structuredClone(manifest);const item=m.prs[0].paths[0];
 const t=new Map(fake);t.set(item.to,{mode:'120000',sha:item.sha});
 assert.throws(()=>validateTeamSnapshots(m,t,fullReloc),/MODE_CHANGED/);
});
test('stored Git tree parser rejects malformed or traversal paths',()=>{
 const tab=String.fromCharCode(9);
 assert.equal(parseTree('100644 blob '+'a'.repeat(40)+tab+'models/v2/weight.gz').size,1);
 for(const bad of ['../outside','./relative','models/../secrets','a//b'])
  assert.throws(()=>parseTree('100644 blob '+'b'.repeat(40)+tab+bad),/BAD_GIT_TREE_RECORD/);
});
