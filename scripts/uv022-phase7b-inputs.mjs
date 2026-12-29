// The Phase 7B model input contract and row eligibility, applied to the
// exported dataset. Rules: config/phase6b/reviews/scientific-criteria.md.
import {createHash} from "node:crypto";

// Minimum labelled rows before any accuracy claim. Test labels stay sealed, so
// the test floor cannot be checked here.
export const MINIMUM_LABELLED=Object.freeze({train:2000,validation:500});
export const LABELLED_HORIZON="T-6h";

/** Ordered input columns: signed inputs first, then registered extra inputs. */
// How a record came to be sampled. Kept for coverage, splits and unseen-airport
// tests; as inputs they would let a model memorise airports or find the test days.
export const NOT_MODEL_INPUTS=Object.freeze(["sample_run_day_index","sample_slot_code","sample_airport_code"]);

export function inputContract(rows,registered=[]){
 const signed=[...new Set(rows.flatMap(r=>Object.keys(r.features)))].sort();
 const extra=[...new Set([...registered,...rows.flatMap(r=>Object.keys(r.extended??{}))])].filter(n=>!NOT_MODEL_INPUTS.includes(n)).sort();
 const columns=[...signed.map(n=>"signed."+n),...extra.map(n=>"extra."+n)];
 return Object.freeze({columns:Object.freeze(columns),sha256:createHash("sha256").update(columns.join("\n")).digest("hex")});
}

/** Why a row may not be used to fit or tune a model; empty when it may. */
export function ineligible(row){
 const why=[];
 if(row.split==="test")why.push("sealed_test");
 if(row.horizon!==LABELLED_HORIZON)why.push("unlabelled_horizon");
 else if(row.split!=="test"&&row.label!==0&&row.label!==1)why.push("no_label");
 return why;
}

/** Fit and tuning rows in contract order. A missing input stays null. */
export function modelRows(rows,contract){
 return rows.filter(r=>!ineligible(r).length).map(r=>({releaseRowId:r.releaseRowId,split:r.split,studyDay:r.studyDay,label:r.label,
  inputs:contract.columns.map(c=>{
   const at=c.indexOf("."),v=(c.slice(0,at)==="signed"?r.features:r.extended)?.[c.slice(at+1)];
   return v===undefined?null:v;
  })}));
}

/** Counts only: how many rows can be used, why others cannot, and what may be claimed. */
export function readiness(rows,registered=[]){
 const contract=inputContract(rows,registered),eligible={train:0,validation:0},excluded={};
 for(const r of rows){
  const why=ineligible(r);
  if(!why.length)eligible[r.split]++;
  else for(const w of why)excluded[w]=(excluded[w]??0)+1;
 }
 const short=Object.entries(MINIMUM_LABELLED).filter(([split,n])=>eligible[split]<n).map(([split])=>split);
 return {inputColumns:contract.columns.length,inputContractSha256:contract.sha256,eligible,excluded,
  claim:short.length?"EXPLORATORY_ONLY":"MINIMUM_SAMPLE_MET",short};
}

/** Whether a fitted model may score one row. It abstains on a different input
 * contract, or on a missing input it was not trained to see missing. */
export function scoring(row,contract,model){
 if(model.inputContractSha256!==contract.sha256)return {score:false,why:["different_input_contract"]};
 const mayBeMissing=new Set(model.trainedWithMissing??[]);
 const [inputs]=modelRows([{...row,split:"train",horizon:LABELLED_HORIZON,label:0}],contract).map(r=>r.inputs);
 const why=contract.columns.filter((c,i)=>inputs[i]===null&&!mayBeMissing.has(c)).map(c=>"missing:"+c);
 return why.length?{score:false,why}:{score:true,inputs};
}
