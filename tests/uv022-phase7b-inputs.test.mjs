import test from "node:test";
import assert from "node:assert/strict";
import {inputContract,ineligible,modelRows,readiness} from "../scripts/uv022-phase7b-inputs.mjs";

const row=(id,split,horizon,label,extended=null)=>({releaseRowId:id,split,horizon,label:split==="test"?null:label,studyDay:1,features:{b:2,a:null},extended});

test("only labelled six-hour development rows are used to fit",()=>{
 const rows=[row("1","train","T-6h",1,{z:3}),row("2","train","T-90m",null),row("3","validation","T-6h",null),row("4","test","T-6h",1),row("5","validation","T-6h",0)];
 assert.deepEqual(rows.map(ineligible),[[],["unlabelled_horizon"],["no_label"],["sealed_test"],[]]);
 const contract=inputContract(rows,["y"]);
 assert.deepEqual(contract.columns,["signed.a","signed.b","extra.y","extra.z"]);
 assert.deepEqual(modelRows(rows,contract).map(r=>[r.releaseRowId,r.label,r.inputs]),
  [["1",1,[null,2,null,3]],["5",0,[null,2,null,null]]]);
});

test("a small sample supports no accuracy claim",()=>{
 const out=readiness([row("1","train","T-6h",1)]);
 assert.equal(out.claim,"EXPLORATORY_ONLY");
 assert.deepEqual(out.short,["train","validation"]);
 assert.deepEqual(out.eligible,{train:1,validation:0});
 const many=[...Array(2000)].map((_,i)=>row("t"+i,"train","T-6h",0)).concat([...Array(500)].map((_,i)=>row("v"+i,"validation","T-6h",1)));
 assert.equal(readiness(many).claim,"MINIMUM_SAMPLE_MET");
});

test("the contract changes when a column is added",()=>{
 assert.notEqual(inputContract([],["a"]).sha256,inputContract([],["a","b"]).sha256);
});

test("a model abstains on a missing input it did not learn, and on another contract",async()=>{
 const {scoring,inputContract}=await import("../scripts/uv022-phase7b-inputs.mjs");
 const row={features:{a:1},extended:{b:null}},contract=inputContract([row]);
 const model={inputContractSha256:contract.sha256,trainedWithMissing:[]};
 assert.deepEqual(scoring(row,contract,model),{score:false,why:["missing:extra.b"]});
 assert.deepEqual(scoring(row,contract,{...model,trainedWithMissing:["extra.b"]}),{score:true,inputs:[1,null]});
 assert.deepEqual(scoring(row,contract,{...model,inputContractSha256:"0"}).why,["different_input_contract"]);
});
