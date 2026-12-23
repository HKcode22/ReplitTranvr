import {test} from "node:test";
import assert from "node:assert/strict";
import {validateCycleTwoProposal,previewCycleTwoFromFile} from "../scripts/uv022-cycle2-proposal-preflight.mjs";
const iso=n=>new Date(n).toISOString();
const end="2026-12-27T04:00:00.000Z";
function candidate(){
 const start=Date.parse("2027-01-04T00:00:00.000Z"),days=[];
 for(let i=0;i<31;i++){
  let s=start+i*86400000;
  days.push({runDayIndex:i+1,partition:i<20?"train":i<25?"validation":"test",
   serviceWindowStartUtc:iso(s),serviceWindowEndUtc:iso(s+4*3600000)});
 }
 return {schema:"travnr.phase6b.cycle2.prospective-draft.v1",
  status:"PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO",days,
  independentSignaturesVerified:false,scientificApproval:false,
  sourceRightsApproved:false,budgetApproved:false,paidGo:false,signedManifestSha256:null};
}
test("structure can be reviewed without declaring signed source authority",()=>{
 const o=validateCycleTwoProposal(candidate(),end);
 assert.equal(o.status,"CYCLE2_DRAFT_STRUCTURE_VALID_NOT_SIGNED_NOT_COMMISSIONED");
 assert.equal(o.independentApproval,false);assert.equal(o.paidGo,false);
});
test("missing cycle two means not commissioned, never empty active source",()=>{
 assert.deepEqual(previewCycleTwoFromFile("/absent/uv022-cycle2.json",end),
  {status:"CYCLE2_NO_REVIEWED_PROSPECTIVE_PLAN_EXISTS",paidGo:false});
});
test("cycle one dates cannot be reused for second prospective cycle",()=>{
 let d=candidate();d.days[0].serviceWindowStartUtc=end;
 assert.throws(()=>validateCycleTwoProposal(d,end),/DAY_OR_OVERLAP_1/);
});
test("fake signed approvals inside a draft are rejected",()=>{
 let d=candidate();d.scientificApproval=true;
 assert.throws(()=>validateCycleTwoProposal(d,end),/UNAUTHORIZED_OR_INVALID_DRAFT/);
});
test("duplicate/overlapping days rejected",()=>{
 let d=candidate();d.days[20].serviceWindowStartUtc=d.days[19].serviceWindowStartUtc;
 assert.throws(()=>validateCycleTwoProposal(d,end),/DAY_OR_OVERLAP_21/);
});
