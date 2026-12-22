import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyLink,checkLayout,ROOT} from '../scripts/pilot-workspace-layout.mjs';
test('reorganized directory links preserve original source paths',()=>{
 const r=checkLayout();assert.equal(r.categoryFolders,9);
 assert.ok(r.liveOriginalSymlinks>=60);assert.equal(r.copiedOriginalSourceFiles,0);
 assert.equal(r.deletedOriginalPaths,0);assert.equal(r.renamedOriginalPaths,0);
});
test('reject outside-repository or absolute symlink destinations',()=>{
 const path='00-PILOT-WORKSPACE/06-TEAM-RESEARCH-ROUNDS/bad';
 for(const target of ['/etc/passwd','../../../../../../etc/passwd',
   '../../00-PILOT-WORKSPACE/README.md','../../not-present-anywhere.md']){
  assert.throws(()=>classifyLink(ROOT,path,target),/PILOT_WORKSPACE_/);
 }
});
test('preserve original separately named round2 script and round2 science',()=>{
 const src=classifyLink(ROOT,'00-PILOT-WORKSPACE/06-TEAM-RESEARCH-ROUNDS/04-round-2-v2v3-training-code',
   '../../research/model-showdown/scripts/round2');
 const notes=classifyLink(ROOT,'00-PILOT-WORKSPACE/06-TEAM-RESEARCH-ROUNDS/05-round-2-research-notes',
   '../../research/model-showdown/round2');
 assert.notEqual(src,notes);assert.equal(src,'research/model-showdown/scripts/round2');
 assert.equal(notes,'research/model-showdown/round2');
});
