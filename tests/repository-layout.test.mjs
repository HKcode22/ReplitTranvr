import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGitTree,duplicates,forbiddenDiff,brokenLinks,summary,inventory,checkRepository,parseOriginalPaths,originalPathStatus,repeatedBasenames,filenameConflicts,readRelocationManifest,unapprovedFileRemovals} from '../scripts/pilot-repository-map.mjs';
const row=(sha,path)=>'100644 blob '+sha+'\t'+path;
test('true original Git object sha inventory without path traversal',()=>{
 const a=parseGitTree(row('a'.repeat(40),'models/v1/x')+'\n'+row('a'.repeat(40),'models/v2/x'));
 assert.equal(a.length,2);assert.equal(a[0].path,'models/v1/x');
 assert.throws(()=>parseGitTree(row('a'.repeat(40),'../private')),/Unsafe/);
});
test('only identical-content model blobs qualify, not same-basename code',()=>{
 const f=parseGitTree([
  row('a'.repeat(40),'models/v1/x'),row('a'.repeat(40),'models/v2/x'),
  row('b'.repeat(40),'server/live/store.mjs'),row('c'.repeat(40),'server/booking/store.mjs')].join('\n'));
 assert.equal(duplicates(f).length,1);assert.equal(summary(f).extraIdenticalPaths,1);
});
test('original model-content duplicate count excludes Git symlink navigation',()=>{
 const f=parseGitTree('100644 blob '+'a'.repeat(40)+'\tmodels/v2/model.bin\n'+
 '120000 blob '+'a'.repeat(40)+'\t00-PILOT-WORKSPACE/03-MODEL-TRAINING/model-shortcut');
 assert.equal(duplicates(f).length,0);
});
test('only recorded exact-blob research moves and unwanted generated alias removals are allowed',()=>{
 assert.deepEqual(forbiddenDiff('A\treadme.md\nM\tcode.mjs'),[]);
 assert.equal(forbiddenDiff('D\toriginal.py').length,1);
 assert.equal(forbiddenDiff('R100\tfrom.py\tto.py').length,1);
 assert.deepEqual(unapprovedFileRemovals('D\tPILOT/Data\nR100\tresearch/model-showdown/a.py\tscripts/combined-history/a.py',
  [{from:'research/model-showdown/a.py',to:'scripts/combined-history/a.py'}]),[]);
 assert.equal(unapprovedFileRemovals('D\tgovernance/README.md').length,1);
});
test('navigation detects unavailable relative links and accepts directories',()=>{
 assert.deepEqual(brokenLinks('docs/README.md','[here](../server/)',p=>p.endsWith('/server')),[]);
 assert.deepEqual(brokenLinks('docs/README.md','[missing](unavailable.md)',()=>false),['unavailable.md']);
});
test('complete generated listing keeps source path and does not expand checkpoint archive',()=>{
 const x=parseGitTree(row('a'.repeat(40),'scripts/train.mjs')+'\n'+row('b'.repeat(40),'checkpoints-progress/2026-01-01/2026-01-01T00-00-00-000Z-aaaaaaaaaaaa.md'));
 const m=inventory(x);assert.match(m,/scripts\/train.mjs/);
 assert.match(m,/timestamped checkpoints/);
});
test('current real HEAD folder links and no-delete policy validated, no files modified',()=>{
 const r=checkRepository();assert.ok(r.files>100);assert.equal(r.deletedOrRenamedFiles,0);
 assert.equal(r.readOnly,true);assert.ok(r.navigationPages>=14);
 assert.equal(r.originalMovedPathsConserved,192);
 assert.equal(r.checkpointReportBlobsMovedIdentically,314);
 assert.equal(r.unwantedGeneratedAliasesRemoved,83);
});

test('all user-facing documentation, research, models and Actions path changes run no-delete CI',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/verify.yml',import.meta.url),'utf8');
 for(const path of ['docs/**','reports/**','research/**','models/**','schema/**','.github/workflows/**'])
  assert.ok(workflow.includes("'"+path+"'"),'Missing fast CI watcher for '+path);
});

test('original 1136-path frozen manifest is intact even after later commits',()=>{
 const baseline=parseOriginalPaths(readFileSync(new URL('../governance/PILOT_ORIGINAL_PATH_BASELINE.tsv',import.meta.url),'utf8'));
 assert.equal(baseline.length,1136);
 assert.equal(new Set(baseline.map(x=>x.path)).size,baseline.length);
 const result=checkRepository();
 assert.equal(result.originalBaselinePathsPreserved,1136);
 assert.equal(result.originalBaselinePathsMissing,0);
 assert.equal(result.originalMovedPathsConserved,192);
});
test('permanent original paths cannot vanish or become symlinks; code edits remain allowed',()=>{
 const base=parseOriginalPaths('# baseline\n100644\ta.py\n100644\tb.py\n');
 const ok=parseGitTree(row('c'.repeat(40),'a.py')+'\n'+row('d'.repeat(40),'b.py'));
 assert.equal(originalPathStatus(ok,base).preserved,2);
 const gone=originalPathStatus(ok.slice(0,1),base);
 assert.deepEqual(gone.missing,['b.py']);
 const switched=parseGitTree('120000 blob '+'a'.repeat(40)+'\ta.py\n'+row('d'.repeat(40),'b.py'));
 assert.equal(originalPathStatus(switched,base).modeChanged.length,1);
 assert.throws(()=>parseOriginalPaths('100644\ta.py\n100644\ta.py'),/INVALID/);
 assert.throws(()=>parseOriginalPaths('100644\t..\/secrets'),/INVALID/);
});
test('same basename is not necessarily duplicate content and report does not mutate paths',()=>{
 const src=parseGitTree([row('a'.repeat(40),'server/live/store.mjs'),
  row('b'.repeat(40),'server/booking/store.mjs'),
  row('c'.repeat(40),'models/v2/a.gz'),row('c'.repeat(40),'models/v3/a.gz')].join('\n'));
 const groups=repeatedBasenames(src);
 assert.equal(groups.length,2);
 assert.equal(groups.find(x=>x.name==='store.mjs').distinctBlobs,2);
 assert.equal(groups.find(x=>x.name==='a.gz').identicalBytes,true);
 const report=filenameConflicts(src);
 assert.match(report,/NOT identical/);
 assert.match(report,/byte-identical/);
});

test('all 192 real relocated source blobs are pinned and retained and no original content is discarded',()=>{
 const m=readRelocationManifest();
 assert.equal(m.relocations.length,192);
 const out=checkRepository();
 assert.equal(out.originalBaselinePathsPreserved,1136);
 assert.equal(out.originalMovedPathsConserved,192);
 assert.equal(out.linkRepairedHistoricalMarkdown,7);
 assert.equal(out.originalUnmodifiedRelocatedBlobs,185);
 assert.equal(out.additionalPreservedCheckpointOriginalBlobs,314);
 const report=originalPathStatus(parseGitTree(row('a'.repeat(40),'new/a.py')),
  parseOriginalPaths('100644'+String.fromCharCode(9)+'old/a.py'+String.fromCharCode(10)),[{from:'old/a.py',to:'new/a.py',mode:'100644',sha:'b'.repeat(40)}]);
 assert.deepEqual(report.changedBlobs,['old/a.py']);
});
