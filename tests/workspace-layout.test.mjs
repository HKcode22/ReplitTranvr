import test from 'node:test';
import assert from 'node:assert/strict';
import {checkLayout,validateLayoutPaths} from '../scripts/pilot-workspace-layout.mjs';
test('real research source bytes moved, 192 originals retained and generated folder shortcuts absent',()=>{
 const r=checkLayout();
 assert.equal(r.status,'PILOT_REAL_RESEARCH_ORGANIZATION_VERIFIED');
 assert.equal(r.originalRelocatedFiles,192);
 assert.equal(r.removedGeneratedAliasFiles,83);
 assert.equal(r.originalScientificSourceHashesPreserved,true);
 assert.equal(r.linkRepairedDocuments,7);
 assert.equal(r.exactCheckpointBlobsMoved,314);
 assert.equal(r.oldCheckpointFolderRemovedWithoutSourceLoss,true);
 assert.equal(r.originalArchivedDocumentSHAsRetainedInHistory,true);
});
test('forbid another nested research folder or fake retained original',()=>{
 const rel=[{from:'research/model-showdown/a.py',to:'scripts/combined-history/a.py'}];
 assert.equal(validateLayoutPaths(['research/README.md','scripts/combined-history/a.py'],rel).relocated,1);
 assert.throws(()=>validateLayoutPaths(['research/one/two.md','scripts/combined-history/a.py'],rel),/STILL_NESTED/);
 assert.throws(()=>validateLayoutPaths(['PILOT/Data','scripts/combined-history/a.py'],rel),/UNWANTED_NESTED_ROOT/);
 assert.throws(()=>validateLayoutPaths(['research/model-showdown/a.py'],rel),/UNWANTED_NESTED_ROOT/);
 assert.throws(()=>validateLayoutPaths(['research/README.md'],rel),/MOVE_MISSING/);
});
