import {test} from "node:test";
import assert from "node:assert/strict";
import {buildDataset} from "../scripts/uv022-phase7b-dataset.mjs";

const row=(id,split,extra={})=>({releaseRowId:id,horizon:"T-6h",split,cohortBucket:split==="test"?25:0,
 featureBuckets:{state_bin:1,wind_bin:null},qualityFlags:2,...extra});
const fragment=r=>({rows:[r]});
const bundle=(r,value)=>({schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet:{rows:[{...r,censoring:"censored",qualityFlags:r.qualityFlags|0x10000000}]},
 conditional:{rows:[{releaseRowId:r.releaseRowId,value,censoring:"observed"}]}});

test("one row per record, with its label and what was missing",()=>{
 const a=row("a","train"),b=row("b","train");
 const {rows,summary}=buildDataset({fragments:[fragment(a),fragment(b)],bundles:[bundle(a,1)]});
 assert.deepEqual(rows.map(r=>[r.releaseRowId,r.label,r.studyDay]),[["a",1,1],["b",null,1]]);
 const h=summary.byHorizon["T-6h"];
 assert.deepEqual([h.records,h.labelled,h.labelOnes],[2,1,1]);
 assert.deepEqual(h.inputs,{state_bin:{present:2,missing:0},wind_bin:{present:0,missing:2}});
});
test("a record that survives only in its bundle is still in the dataset",()=>{
 const a=row("a","validation");
 const {rows}=buildDataset({fragments:[],bundles:[bundle(a,0)]});
 assert.deepEqual([rows[0].label,rows[0].qualityFlags],[0,2]);
});
test("held-out test labels and input counts stay sealed",()=>{
 const t=row("t","test");
 const {rows,summary}=buildDataset({fragments:[fragment(t)],bundles:[bundle(t,1)]});
 assert.deepEqual([rows[0].label,rows[0].labelSealed],[null,true]);
 const h=summary.byHorizon["T-6h"];
 assert.deepEqual([h.records,h.testRecords,h.labelled,h.labelOnes,h.inputs.state_bin.present],[1,1,0,0,0]);
});
test("a bundle of another kind stops the export",()=>{
 assert.throws(()=>buildDataset({fragments:[],bundles:[{...bundle(row("a","train"),1),schema:"v39.phase7.durable-derived-bundle.v1"}]}),/BUNDLE_SCHEMA/);
});
test("two different copies of one record, or two labels, stop the export",()=>{
 const a=row("a","train");
 assert.throws(()=>buildDataset({fragments:[fragment(a),fragment({...a,featureBuckets:{state_bin:2,wind_bin:null}})],bundles:[]}),/RECORD_CONFLICT/);
 assert.throws(()=>buildDataset({fragments:[fragment(a)],bundles:[bundle(a,1),bundle(a,0)]}),/LABEL_CONFLICT/);
});
test("an extra input that never arrived is counted as missing",()=>{
 const a=row("a","train");
 const {summary}=buildDataset({fragments:[fragment(a)],bundles:[],extended:[{row_id:"a",features:{seen:1}}],registered:["seen","never"]});
 assert.deepEqual(summary.byHorizon["T-6h"].extraInputs,{never:{present:0,missing:1},seen:{present:1,missing:0}});
 assert.equal(summary.extendedPresent.never,0);
});
test("a record never verified before its cutoff is named and left out of every count",()=>{
 const a=row("a","train"),b=row("b","train");
 const input={fragments:[fragment(a),fragment(b)],bundles:[],groups:[{row_id:"a",group_id:"ga"},{row_id:"b",group_id:"gb"}]};
 for(const extra of [{unverified:[{group_id:"gb"}]},{labelStatus:[{group_id:"gb",status:"CUTOFF_NOT_VERIFIED"}]}]){
  const {rows,summary}=buildDataset({...input,...extra});
  assert.deepEqual(rows.map(r=>r.excluded??null),[null,"CUTOFF_NOT_VERIFIED"]);
  assert.deepEqual([summary.records,summary.excludedUnverified,summary.byHorizon["T-6h"].records],[2,1,1]);
 }
});
