// Native historical date solver parity for unsigned Cycle 2 metadata only.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
const base="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const solverPath="server/lib/disruption/phase5CorrectedPairDateGeometryProposal_v39.ts";
const solverBlob="e7e9f02f5e6a017066fc1a566c9cb67d5f7b838a";
const pairPath="data-collection/phase5/evidence/2026-11-09_five_full_frame_pairs_post_selection_kteb_to_kbuf_readonly.json";
const pairBlob="12ce1415a268660aa1b65d82807230e171ad8741";
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const need=(v,k)=>{if(!v)throw Error("UV022_C2_DATE_PARITY_"+k)};
const blob=b=>createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");
async function run(){
 const original=resolve(process.argv[2]??"");
 need(process.argv.length===3&&original!==root,"CHECKOUT");
 need(!["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"].some(k=>process.env[k])&&process.env.ADB_AUTO_COLLECT==="0","OFFLINE");
 need(execFileSync("git",["-C",original,"rev-parse","HEAD"],{encoding:"utf8"}).trim()===base,"ORIGINAL_SHA");
 const solver=readFileSync(join(original,solverPath)),owner=readFileSync(join(original,pairPath));
 need(blob(solver)===solverBlob&&blob(owner)===pairBlob,"ORIGINAL_BLOBS");
 const last=readFileSync(join(root,"config/phase6b/cycle-01/phase6-source-day-31.json"));
 need(blob(last)==="6b769b84e7d269730d6a07df4ecc218c281789b6","C1_LAST_DAY");
 const lastEnd=JSON.parse(last).templates.map(t=>t.serviceWindowEndUtc).sort().at(-1);
 const candidate=JSON.parse(readFileSync(join(root,"config/phase6b/cycle-02/unsigned-date-geometry.json"),"utf8"));
 need(candidate.sourceCommit===base&&candidate.sourceSolverBlob===solverBlob&&candidate.sourcePairBlob===pairBlob&&candidate.cycle1LastServiceEndUtc===lastEnd&&candidate.status==="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"&&candidate.treatmentAssigned===false&&candidate.independentSeedWitnessVerified===false&&candidate.currentEligibilityVerified===false&&candidate.successorRightsApproved===false&&candidate.successorBudgetApproved===false&&candidate.predecessorAuthorityTailVerified===false&&candidate.phase6PaidGo===false&&candidate.providerCalls===0&&candidate.databaseWrites===0,"CANDIDATE_SCOPE");
 const start=Date.parse(candidate.firstRunDateUtc+"T00:00:00.000Z");
 need(Number.isFinite(start)&&start-Date.parse(lastEnd)>=72*3600000,"C1_SERVICE_BUFFER");
 const {proposeP5RealCorrectedPairDateGeometry:solve}=await import(pathToFileURL(join(original,solverPath)).href);
 const result=solve({ownerCorrectedReadback:JSON.parse(owner),firstRunDateUtc:candidate.firstRunDateUtc});
 need(result.status==="DATE_GEOMETRY_CANDIDATE_ONLY_NOT_SCIENCE_FREEZE"&&result.days.length===31&&result.days.filter(d=>d.airportsIfKnown===null).length===21&&result.dateMapSha256===candidate.dateMapSha256&&JSON.stringify(result.days)===JSON.stringify(candidate.days)&&JSON.stringify(result.skippedDatesByReason)===JSON.stringify(candidate.skippedDatesByReason)&&result.lastRunDateUtc===candidate.lastRunDateUtc&&result.phase6PaidGo===false,"NATIVE_RESULT");
 // A postponed calendar is checked against the same original solver.
 const settings=JSON.parse(readFileSync(join(root,"config/phase6b/cycle-02/stage-settings.json"),"utf8"));
 if(settings.nextGeometry){
  const next=JSON.parse(readFileSync(join(root,settings.nextGeometry),"utf8"));
  const again=solve({ownerCorrectedReadback:JSON.parse(owner),firstRunDateUtc:next.firstRunDateUtc});
  need(again.status==="DATE_GEOMETRY_CANDIDATE_ONLY_NOT_SCIENCE_FREEZE"&&again.dateMapSha256===next.dateMapSha256&&JSON.stringify(again.days)===JSON.stringify(next.days)&&JSON.stringify(again.skippedDatesByReason)===JSON.stringify(next.skippedDatesByReason)&&again.lastRunDateUtc===next.lastRunDateUtc,"NEXT_GEOMETRY");
 }
 console.log(JSON.stringify({status:"UV022_C2_NATIVE_DATE_GEOMETRY_PARITY_NOT_APPROVED",parentDays:31,firstRunDateUtc:result.firstRunDateUtc,lastRunDateUtc:result.lastRunDateUtc,providerCalls:0,databaseWrites:0,paidGo:false}));
}
run().catch(e=>{console.error(/^UV022_C2_DATE_PARITY_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UV022_C2_DATE_PARITY_HOLD");process.exitCode=2});
