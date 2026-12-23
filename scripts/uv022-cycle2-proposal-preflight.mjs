// S104: finite prospective Cycle 2 draft validation. NEVER a signing authority,
// production loader, billing grant, cron, DB writer or paid admission.
import {readFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
const fail=x=>{throw Error("UV022_CYCLE2_PREVIEW_"+x)};
const iso=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&
 Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const SHA=/^[a-f0-9]{64}$/;
export function validateCycleTwoProposal(p,cycle1LastServiceEndUtc){
 if(!p||p.schema!=="travnr.phase6b.cycle2.prospective-draft.v1"||
    p.status!=="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"||
    !iso(cycle1LastServiceEndUtc)||!Array.isArray(p.days)||p.days.length!==31||
    p.independentSignaturesVerified!==false||p.scientificApproval!==false||
    p.sourceRightsApproved!==false||p.budgetApproved!==false||p.paidGo!==false||
    ![null,undefined].includes(p.signedManifestSha256))fail("UNAUTHORIZED_OR_INVALID_DRAFT");
 const prev=Date.parse(cycle1LastServiceEndUtc),seen=new Set();
 let last=prev;
 for(let i=0;i<31;i++){
  const d=p.days[i],partition=i<20?"train":i<25?"validation":"test";
  if(!d||d.runDayIndex!==i+1||d.partition!==partition||
     !iso(d.serviceWindowStartUtc)||!iso(d.serviceWindowEndUtc)||
     Date.parse(d.serviceWindowStartUtc)<=last||
     Date.parse(d.serviceWindowEndUtc)<=Date.parse(d.serviceWindowStartUtc)||
     seen.has(d.serviceWindowStartUtc))fail("DAY_OR_OVERLAP_"+(i+1));
  // The scientific calendar solver, source-rights and independent signer
  // supply the actual geometry. This draft parser MUST NOT invent draw
  // assignments, provider identifiers, randomization or flight requests.
  if(d.approved===true||d.paidGo===true||d.generatedSignedQueries?.length)
   fail("FAKE_AUTHORITY_"+(i+1));
  seen.add(d.serviceWindowStartUtc);
  last=Date.parse(d.serviceWindowEndUtc);
 }
 return Object.freeze({
  status:"CYCLE2_DRAFT_STRUCTURE_VALID_NOT_SIGNED_NOT_COMMISSIONED",
  days:31,split:{train:20,validation:5,test:6},
  lastWindowUtc:new Date(last).toISOString(),
  independentApproval:false,paidGo:false,providerCalls:0,databaseWrites:0
 });
}
export function previewCycleTwoFromFile(path,cycle1End){
 if(!existsSync(path))return Object.freeze({status:"CYCLE2_NO_REVIEWED_PROSPECTIVE_PLAN_EXISTS",paidGo:false});
 let p;try{p=JSON.parse(readFileSync(path,"utf8"))}catch{fail("JSON")}
 return validateCycleTwoProposal(p,cycle1End);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  // A path cannot create paid or scientific authority; output is diagnostics.
  const path=process.argv[2];
  const end=process.argv[3];
  if(!path||!end)fail("USAGE_FILE_AND_EXACT_CYCLE1_LAST_SERVICE_END");
  console.log(JSON.stringify(previewCycleTwoFromFile(path,end)));
 }catch(e){console.error(e.message);process.exitCode=2;}
}
