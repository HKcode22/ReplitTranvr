import test from "node:test";
import assert from "node:assert/strict";
import {missingLabelReport} from "../scripts/uv022-phase7b-missing-labels.mjs";

// Night flights lose their label far more often than day flights here.
const rows=Array.from({length:400},(_,i)=>{
 const night=i%2,kept=night?i%10===1:i%10!==0;
 return {releaseRowId:"r"+i,horizon:"T-6h",split:i<320?"train":"validation",features:{night:night?"yes":"no"},
  extended:{size:i%7},label:kept?(i%5===0?1:0):null};
});

test("labelled rows from a group that loses labels are weighted up, and nothing is filled in",()=>{
 const {report,weights}=missingLabelReport(rows);
 assert.equal(report.weighting,"INVERSE_PROBABILITY_STABILISED_CLIPPED");
 assert.equal(report.inputsThatDiffer[0].input,"night");
 const mean=night=>{const w=rows.filter(r=>r.features.night===night&&weights.has(r.releaseRowId)).map(r=>weights.get(r.releaseRowId));return w.reduce((a,b)=>a+b,0)/w.length};
 assert.ok(mean("yes")>2*mean("no"),"night rows stand for more");
 assert.ok(rows.filter(r=>r.label===null).every(r=>!weights.has(r.releaseRowId)));
 assert.ok(report.effectiveSampleSize<rows.filter(r=>r.split==="train"&&r.label!==null).length);
 const t=report.bounds.train;
 assert.ok(t.lowestPossibleRate<=t.rateAmongLabelled&&t.rateAmongLabelled<=t.highestPossibleRate);
});

test("sealed test rows are not read, and too few rows give no weights",()=>{
 const out=missingLabelReport([...rows.slice(0,5),{releaseRowId:"t",horizon:"T-6h",split:"test",features:{night:"x"},label:1}]);
 assert.equal(out.report.weighting,"NOT_NEEDED_OR_NOT_POSSIBLE");
 assert.equal(out.weights.size,0);
 assert.equal(out.report.bounds.train.records,5);
});
