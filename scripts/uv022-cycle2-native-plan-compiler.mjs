// G11: branch-owned native unsigned successor-plan compiler.
// Exact historical pure compiler; no DB, provider, signer, active authority,
// fabricated selection or assumption that a candidate hash is approval.
import {createHash} from "node:crypto";
import {openSync,closeSync,readSync,fstatSync,lstatSync,realpathSync,mkdirSync,writeFileSync,fsyncSync,constants} from "node:fs";
import {dirname,join,isAbsolute,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {compileP6UnsignedFutureSourceDayPlans} from "./uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts";
import {buildP5PrelaunchSlotBudgetEnvelope} from "./uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
const h=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const need=(v,c)=>{if(!v)throw Error("UV022_C2_COMPILER_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const slots=["HUB","MID_A","MID_B","REGIONAL"];
export function compileCycleTwoPlanCandidate({geometry,expectedGeometrySha256,predecessor,stage,envelope,timing,expectedStageInputSha256,expectedShapeEnvelopeSha256,expectedTimingJsonSha256}){
 need(geometry?.schema==="travnr.phase6b.cycle2.original-date-geometry-review-candidate.v1"&&geometry.status==="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"&&sha(expectedGeometrySha256)&&h(geometry)===expectedGeometrySha256&&Array.isArray(geometry.days)&&geometry.days.length===31,"DATE_GEOMETRY_PIN");
 need(predecessor&&sha(predecessor.manifestSha256)&&sha(predecessor.calendarSha256)&&stage?.manifestSha256!==predecessor.manifestSha256&&stage?.calendarSha256!==predecessor.calendarSha256&&stage?.slotBudgetInput&&Array.isArray(envelope?.days)&&envelope.days.length===31,"DISTINCT_CYCLE");
 const previousEnd=Date.parse(predecessor.activeAuthorityUntilUtc);
 need(Number.isFinite(previousEnd)&&previousEnd>=Date.parse(geometry.cycle1LastServiceEndUtc)&&new Date(previousEnd).toISOString()===predecessor.activeAuthorityUntilUtc,"PREDECESSOR_TAIL");
 for(let i=0;i<31;i++){
  const g=geometry.days[i],d=envelope.days[i];
  need(g?.runDayIndex===i+1&&d?.runDayIndex===i+1&&d.startUtc===g.conservativeStartUtc&&d.utcSlot===g.utcSlot&&d.pairId===g.pairId&&d.crossoverPeriod===g.crossoverPeriod&&d.partition===(i<20?"train":i<25?"validation":"test"),"GEOMETRY_OR_PARTITION_DRIFT");
  need(g.airportsIfKnown===null?d.pairedAirportCandidates===null:d.pairedAirportCandidates&&slots.every(s=>d.pairedAirportCandidates[s]===g.airportsIfKnown[s]),"PAIRED_SITE_DRIFT");
 }
 const result=compileP6UnsignedFutureSourceDayPlans({stage,envelope,timing,expectedStageInputSha256,expectedShapeEnvelopeSha256,expectedTimingJsonSha256});
 const budget=buildP5PrelaunchSlotBudgetEnvelope(stage.slotBudgetInput);
 need(result.status==="UNSIGNED_31_DAY_METADATA_REVIEW_CANDIDATE_NO_GO"&&result.files.length===31&&result.phase6PaidGo===false&&result.providerCalls===0&&result.databaseWrites===0&&result.ordinaryAirportSelectionsCreated===0&&budget.phase6PaidGo===false&&budget.prelaunchEnvelopeSha256===result.costEnvelopeSha256,"NATIVE_COMPILER_RESULT");
 const horizonCounts={"T-24h":0,"T-6h":0,"T-90m":0};
 for(const f of result.files){
  const plan=JSON.parse(f.bytes);
  for(const q of plan.templates){need(Date.parse(q.scheduledRequestUtc)>=previousEnd&&Object.hasOwn(horizonCounts,q.horizon),"ACQUISITION_BEFORE_PREDECESSOR_TAIL");horizonCounts[q.horizon]++}
 }
 const report={status:"CYCLE2_31_NATIVE_PLAN_CANDIDATES_NOT_SIGNED_NOT_APPROVED",parentDays:31,splits:{train:20,validation:5,test:6},templates:result.totalPlannedQueries,horizonCounts,ordinaryAirportSelectionsCreated:0,budgetChargeDates:budget.utcCategoryRows.length,cycleSourceUnits:budget.cycleSourceUnits,cycleOtherUnits:budget.cycleOtherUnits,independentReviewVerified:false,scientificAuthority:false,providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperties(report,{privatePlanFiles:{value:result.files,enumerable:false},privateBudget:{value:budget,enumerable:false}});
 return Object.freeze(report);
}

 // Offline owner-side materialization. The input digest authenticates bytes
 // against a separately supplied commitment, not the independence of review.
 // The new private directory is never a signed-day source or runtime loader.
 const inputKeys=["geometry","expectedGeometrySha256","predecessor","stage","envelope","timing","expectedStageInputSha256","expectedShapeEnvelopeSha256","expectedTimingJsonSha256"].sort().join("|");
 const fileDigest=bytes=>createHash("sha256").update(bytes).digest("hex");
 function readCandidateInput(path,expectedInputSha256){
  need(typeof path==="string"&&sha(expectedInputSha256),"INPUT_FILE_PIN");
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
   const st=fstatSync(fd);
   need(st.isFile()&&st.size>=2&&st.size<=8388608,"INPUT_FILE_BOUND");
   const bytes=Buffer.alloc(st.size);let n=0;
   while(n<bytes.length){const m=readSync(fd,bytes,n,bytes.length-n,null);need(m>0,"INPUT_FILE_CHANGED");n+=m}
   need(readSync(fd,Buffer.alloc(1),0,1,null)===0&&fileDigest(bytes)===expectedInputSha256,"INPUT_FILE_PIN");
   const x=JSON.parse(bytes.toString("utf8"));
   need(x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join("|")===inputKeys,"INPUT_FILE_SCHEMA");
   return x;
  }finally{closeSync(fd)}
 }
 function writeExclusive(path,bytes){
  const fd=openSync(path,"wx",0o600);
  try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
 }
 export function materializeCycleTwoUnsignedCandidate({inputPath,expectedInputSha256,outputDirectory,observedAtUtc}){
  const x=readCandidateInput(inputPath,expectedInputSha256);
  const at=Date.parse(observedAtUtc);
  need(Number.isFinite(at)&&new Date(at).toISOString()===observedAtUtc,"OBSERVED_CLOCK");
  const result=compileCycleTwoPlanCandidate(x);
  // A frozen historical proposal can be inspected with the pure compiler,
  // but may not be exported as a new prospective package after its draw lead.
  need(x.envelope.days.every(d=>Date.parse(d.latestPermittedEarlyDrawUtcInclusive)>at)&&
   result.privatePlanFiles.every(f=>JSON.parse(f.bytes).templates.every(t=>Date.parse(t.scheduledRequestUtc)>at)),"ELAPSED_DRAW_OR_ACQUISITION");
  const entries=result.privatePlanFiles.map((f,i)=>{
   const name="phase6-source-day-"+String(i+1).padStart(2,"0")+".json";
   need(f.runDayIndex===i+1&&typeof f.bytes==="string"&&sha(f.sha256)&&fileDigest(f.bytes)===f.sha256,"OUTPUT_PLAN_PIN");
   return {name,bytes:f.bytes,sha256:f.sha256,runDayIndex:i+1};
  });
  need(entries.length===31,"OUTPUT_PLAN_COUNT");
  const budgetBytes=JSON.stringify(result.privateBudget);
  const manifest={schema:"travnr.phase6b.cycle2.unsigned-review-package.v1",
   status:"UNSIGNED_REVIEW_CANDIDATE_NOT_APPROVED_NO_GO",observedAtUtc,inputSha256:expectedInputSha256,
   manifestSha256:x.stage.manifestSha256,calendarSha256:x.stage.calendarSha256,
   predecessorManifestSha256:x.predecessor.manifestSha256,predecessorCalendarSha256:x.predecessor.calendarSha256,
   files:entries.map(({name,sha256,runDayIndex})=>({name,sha256,runDayIndex})),
   budget:{name:"unsigned-seven-category-budget.json",sha256:fileDigest(budgetBytes)},
   parentDays:result.parentDays,splits:result.splits,templates:result.templates,horizonCounts:result.horizonCounts,
   independentReviewVerified:false,scientificAuthority:false,paidGo:false};
  // Never overwrite or emit private candidate files into a shared directory.
  need(typeof outputDirectory==="string"&&isAbsolute(outputDirectory)&&resolve(outputDirectory)===outputDirectory,"OUTPUT_DIRECTORY");
  const parent=dirname(outputDirectory),st=lstatSync(parent);
  need(st.isDirectory()&&!st.isSymbolicLink()&&realpathSync(parent)===parent&&(st.mode&0o077)===0&&
   (typeof process.getuid!=="function"||st.uid===process.getuid()),"OUTPUT_PARENT_PRIVATE");
  mkdirSync(outputDirectory,{mode:0o700});
  for(const f of entries)writeExclusive(join(outputDirectory,f.name),f.bytes);
  writeExclusive(join(outputDirectory,manifest.budget.name),budgetBytes);
  // Final manifest is written last; an interrupted directory without this
  // file is incomplete and must not be reused or interpreted as reviewed.
  const manifestBytes=JSON.stringify(manifest);
  writeExclusive(join(outputDirectory,"UNSIGNED_REVIEW_MANIFEST.json"),manifestBytes);
  return Object.freeze({...result,packageManifestSha256:fileDigest(manifestBytes),materializedFiles:33,offlineOnly:true});
 }
 if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{
   const [mode,inputPath,expectedInputSha256,outputDirectory]=process.argv.slice(2);
   need(process.argv.length===6&&mode==="--unsigned-package","CLI_USAGE");
   console.log(JSON.stringify(materializeCycleTwoUnsignedCandidate({inputPath,expectedInputSha256,outputDirectory,observedAtUtc:new Date().toISOString()})));
  }catch(e){console.error(/^UV022_C2_COMPILER_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_C2_COMPILER_PACKAGE_REFUSED");process.exitCode=2}
 }
