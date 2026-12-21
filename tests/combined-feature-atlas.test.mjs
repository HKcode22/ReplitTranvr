import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFeatureAtlas,atlasMarkdown,featureMeaning} from '../scripts/report-combined-feature-atlas.mjs';

test('18 real saved v2/v3 model heads have inspectable column lists and metadata fingerprints',()=>{
 const a=buildFeatureAtlas();
 assert.equal(a.heads.length,18);
 assert.ok(a.totalDistinctFieldNames>100);
 assert.equal(a.comparisons.length,9);
 assert.equal(a.originalTrainingRowsRecovered,false);
 assert.equal(a.combinedModelRetrained,false);
 assert.equal(a.customerReady,false);
 assert.ok(a.heads.every(x=>/^[0-9a-f]{64}$/.test(x.metadataSha256)));
 assert.ok(a.fields.every(x=>x.name&&x.group&&x.meaning));
 for(const h of [2,6,24]){
  for(const t of ['cancel','material','dot']){
   assert.equal(a.heads.filter(x=>x.horizonHours===h&&x.target===t).length,2);
  }
 }
});
test('saved v3 horizon differences and source groups are distinct from a manual scoring formula',()=>{
 const a=buildFeatureAtlas();
 for(const x of a.comparisons){
  if(x.horizonHours===24){
   assert.deepEqual(x.addedNames,[]);
   assert.deepEqual(x.removedNames,[]);
   assert.equal(x.sameColumnOrderAsV2,true);
  }else{
   assert.ok(x.addedNames.some(k=>k==='z_in_turn'));
   assert.ok(x.addedNames.some(k=>k==='z_in_left'));
   assert.ok(x.addedNames.every(k=>k.startsWith('z_in_')));
  }
 }
 const f=a.fields.find(x=>x.name==='z_in_turn');
 assert.equal(f.group,'INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF');
 assert.ok(featureMeaning('z_in_late_vs_turn',f.group).includes('minus scheduled turnaround'));
});
test('learner report distinguishes features from training rows and has source-referenced full column table',()=>{
 const a=buildFeatureAtlas(),md=atlasMarkdown(a);
 assert.ok(md.includes('Every distinct actual saved feature'));
 assert.ok(md.includes('3,000,000/2,000,000'));
 assert.ok(md.includes('no independent 90-minute head')||md.includes('No independent 90-minute head'));
 assert.ok(md.includes('z_in_turn'));
 assert.ok(md.includes('Source family'));
 assert.ok(!md.includes('PNR_'));
 assert.ok(md.length>12000);
});
