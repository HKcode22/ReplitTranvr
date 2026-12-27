import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {parseGitTree,readCheckpointRelocationManifest,verifyCheckpointRelocations}
  from '../scripts/pilot-repository-map.mjs';

test('all 314 original pilot checkpoint blobs remain byte-identical at dated locations',()=>{
 const manifest=readCheckpointRelocationManifest();
 assert.equal(manifest.relocations.length,314);
 assert.deepEqual(manifest.dayCounts,{'2026-12-19':32,'2026-12-20':117,'2026-12-21':78,'2026-12-22':86});
 // GitHub Actions normally fetches only HEAD and its first parent; a
 // future pilot commit cannot assume the December 22 source commit object
 // will still be present in a shallow local checkout. Verify that original
 // source tree WHEN available; otherwise the mandatory manifest continues
 // to pin every original SHA/mode and the current Git tree checks all 314.
 const sourceExists=spawnSync('git',['cat-file','-e',manifest.sourceCommit+'^{tree}'],
     {encoding:'utf8'}).status===0;
 if(sourceExists){
   const original=parseGitTree(execFileSync('git',
     ['ls-tree','-r','--full-tree',manifest.sourceCommit],{encoding:'utf8'}));
   const previous=new Map(original.map(x=>[x.path,x]));
   for(const item of manifest.relocations){
     const x=previous.get(item.from);
     assert.ok(x,'Original checkpoint absent in source tree '+item.from);
     assert.equal(x.sha,item.sha);
     assert.equal(x.mode,item.mode);
   }
 }else{
   assert.match(manifest.sourceCommit,/^[0-9a-f]{40}$/);
 }
 const current=parseGitTree(execFileSync('git',['ls-tree','-r','--full-tree','HEAD'],{encoding:'utf8'}));
 assert.equal(verifyCheckpointRelocations(current,manifest.relocations).relocated,314);
 assert.equal(current.some(x=>x.path.startsWith('checkpoints/')),false);
});
test('corrupt, missing, duplicate-old or symlinked migrated evidence fails closed',()=>{
 const first=readCheckpointRelocationManifest().relocations[0];
 const current=parseGitTree(execFileSync('git',['ls-tree','-r','--full-tree','HEAD'],{encoding:'utf8'}));
 const records=[first];
 assert.throws(()=>verifyCheckpointRelocations(current.filter(x=>x.path!==first.to),records),/EXACT_BLOB_LOSS/);
 assert.throws(()=>verifyCheckpointRelocations(current.map(x=>x.path===first.to?{...x,sha:'a'.repeat(40)}:x),records),/EXACT_BLOB_LOSS/);
 assert.throws(()=>verifyCheckpointRelocations([...current,{...current.find(x=>x.path===first.to),path:first.from}],records),/EXACT_BLOB_LOSS/);
 assert.throws(()=>verifyCheckpointRelocations(current.map(x=>x.path===first.to?{...x,mode:'120000'}:x),records),/EXACT_BLOB_LOSS/);
});
