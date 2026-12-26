// G11: branch-owned native unsigned successor-plan compiler.
// Exact historical pure compiler; no DB, provider, signer, active authority,
// fabricated selection or assumption that a candidate hash is approval.
import {createHash} from "node:crypto";
import {openSync,closeSync,readSync,fstatSync,lstatSync,realpathSync,mkdirSync,writeFileSync,fsyncSync,constants} from "node:fs";
import {dirname,join,isAbsolute,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {compileP6UnsignedFutureSourceDayPlans} from "./uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts";
import {buildP5PrelaunchSlotBudgetEnvelope} from "./uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
import {partitionP5F8ServiceSegments} from "./uv022-cycle-planning/phase5F8SegmentedSourceCoverage_v39.mjs";
const h=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const need=(v,c)=>{if(!v)throw Error("UV022_C2_COMPILER_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const slots=["HUB","MID_A","MID_B","REGIONAL"];

// Original f.8 §8.7: five matched contrasts, not merely global 26/3/2
// totals. Original strict solver assigns pairs 1–3 split, 4–5 six-hour.
// The historical geometry is a proposal; this check is not seed or rights
// approval. Ordinary days remain 4h and unselected.
export function assertCycleTwoMatchedTreatments(days){
 need(Array.isArray(days)&&days.length===31,"TREATMENT_DAY_COUNT");
 const pairs=new Map();let ordinary=0;
 for(const d of days){
  if(d.pairId===null){
   need(d.crossoverPeriod===null&&d.pairRole===null&&d.windowShape==="4h"&&d.pairedAirportCandidates===null,"ORDINARY_TREATMENT");
   ordinary++;continue;
  }
  need(/^pair-[1-5]$/.test(d.pairId)&&[1,2].includes(d.crossoverPeriod)&&["control","alternative"].includes(d.pairRole)&&
   d.pairedAirportCandidates&&slots.every(s=>/^[A-Z]{4}$/.test(d.pairedAirportCandidates[s]??""))&&new Set(slots.map(s=>d.pairedAirportCandidates[s])).size===4,"PAIR_TREATMENT");
  const alt=Number(d.pairId.slice(5))<=3?"2x2h":"up-to-6h";
  need(d.windowShape===(d.pairRole==="control"?"4h":alt),"PAIR_CONTRAST");
  const list=pairs.get(d.pairId)??[];list.push(d);pairs.set(d.pairId,list);
 }
 need(ordinary===21&&pairs.size===5,"F8_PAIR_OR_ORDINARY_COUNT");
 for(const list of pairs.values()){
  const [a,b]=list;
  need(list.length===2&&a.crossoverPeriod===1&&b.crossoverPeriod===2&&a.pairRole!==b.pairRole&&a.utcSlot===b.utcSlot&&a.partition===b.partition&&slots.every(s=>a.pairedAirportCandidates[s]===b.pairedAirportCandidates[s]),"PAIR_REPLAY_OR_ROLE");
  const weekday=x=>new Date(x.startUtc).getUTCDay()%6!==0;
  need(weekday(a)===weekday(b),"PAIR_WEEKDAY");
 }
 return true;
}
// Derive only the treatment shape candidate from an already-frozen
// geometry and independently witnessed seed. Match the exact original
// strict solver's hash preimage (JSON.stringify of the seed/pair string).
// Do not invent region assignments, ordinary ICAOs, rights or budget.
export function buildCycleTwoTreatmentEnvelopeCandidate({geometry,expectedGeometrySha256,crossoverSeed}){
 need(geometry?.schema==="travnr.phase6b.cycle2.original-date-geometry-review-candidate.v1"&&geometry.status==="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"&&sha(expectedGeometrySha256)&&h(geometry)===expectedGeometrySha256&&sha(crossoverSeed)&&Array.isArray(geometry.days)&&geometry.days.length===31,"TREATMENT_INPUT");
 const H=3600000,iso=ms=>new Date(ms).toISOString();
 const days=geometry.days.map((g,i)=>{
  need(g.runDayIndex===i+1&&g.airportsIfKnown!==undefined&&typeof g.conservativeStartUtc==="string"&&Number.isFinite(Date.parse(g.conservativeStartUtc)),"TREATMENT_GEOMETRY");
  let pairRole=null,windowShape="4h";
  if(g.pairId!==null){
   need(/^pair-[1-5]$/.test(g.pairId)&&[1,2].includes(g.crossoverPeriod),"PAIR_TREATMENT");
   const alternativeFirst=parseInt(h(crossoverSeed+"|"+g.pairId).slice(0,8),16)%2===1;
   const alternative=(g.crossoverPeriod===1)===alternativeFirst;
   pairRole=alternative?"alternative":"control";
   if(alternative)windowShape=Number(g.pairId.slice(5))<=3?"2x2h":"up-to-6h";
  }
  const start=Date.parse(g.conservativeStartUtc);
  const seg=windowShape==="2x2h"?[[start,start+2*H],[start+3*H,start+5*H]]:[[start,start+(windowShape==="4h"?4:6)*H]];
  return {runDayIndex:i+1,startUtc:g.conservativeStartUtc,utcSlot:g.utcSlot,partition:i<20?"train":i<25?"validation":"test",windowShape,pairId:g.pairId,crossoverPeriod:g.crossoverPeriod,pairRole,pairedAirportCandidates:structuredClone(g.airportsIfKnown),activeSegments:seg.map(([a,b],j)=>({segmentIndex:j+1,startUtc:iso(a),endUtc:iso(b)})),latestPermittedEarlyDrawUtcInclusive:iso(start-48*H)};
 });
 assertCycleTwoMatchedTreatments(days);
 return Object.freeze({schema:"v39.phase5.31day-shape-with-prospective-adaptive-draws.v1",days,shapeEnvelopeSha256:h(days),phase6PaidGo:false});
}


 // G11: actual date-geometry budget sensitivity before seed selection.
 // Historic Nov15/16 candidate parameters are planning assumptions only,
 // not current quota, rights, price approval or a successor spend grant.
 // Enumerate all 32 orders; never select a seed based on cheaper exposure.
 export function previewCycleTwoBudgetOrders({geometry,expectedGeometrySha256,frame}){
  need(geometry?.schema==="travnr.phase6b.cycle2.original-date-geometry-review-candidate.v1"&&geometry.status==="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"&&sha(expectedGeometrySha256)&&h(geometry)===expectedGeometrySha256&&Array.isArray(geometry.days)&&geometry.days.length===31,"BUDGET_GEOMETRY");
  need(frame?.status==="CYCLE2_FRAME_PAIR_ELIGIBILITY_MATCH_REVIEW_REQUIRED"&&frame.geometrySha256===expectedGeometrySha256&&sha(frame.frameSha256)&&frame.frameCounts?.mismatched===0&&frame.pairedSlots===20&&frame.pairedEligible===20&&frame.pairedUnresolved?.length===0&&frame.paidGo===false&&frame.calendarSigned===false,"FRAME_READBACK");
  const H=3600000,D=24*H,step=900000,day=t=>new Date(t).toISOString().slice(0,10);
  const cats=["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS","FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"];
  const zero=()=>Object.fromEntries(cats.map(k=>[k,0]));
  const scenarios=[];
  for(let mask=0;mask<32;mask++){
   const days=geometry.days.map((g,i)=>{
    const p=g.pairId===null?null:Number(g.pairId.slice(5));
    const alternative=p!==null&&((g.crossoverPeriod===1)===Boolean(mask&(1<<(p-1))));
    const shape=alternative?(p<=3?"2x2h":"up-to-6h"):"4h";
    return {runDayIndex:i+1,pairId:g.pairId,crossoverPeriod:g.crossoverPeriod,pairRole:p===null?null:alternative?"alternative":"control",windowShape:shape,startUtc:g.conservativeStartUtc,utcSlot:g.utcSlot,partition:i<20?"train":i<25?"validation":"test",pairedAirportCandidates:g.airportsIfKnown};
   });
   assertCycleTwoMatchedTreatments(days);
   const rows=new Map(),service=new Set(),outcome=new Set();
   const get=d=>{if(!rows.has(d))rows.set(d,zero());return rows.get(d)};
   let templates=0;
   for(const d of days){
    const start=Date.parse(d.startUtc),segments=(d.windowShape==="2x2h"?[[start,start+2*H],[start+3*H,start+5*H]]:[[start,start+(d.windowShape==="4h"?4:6)*H]]).map(([s,e])=>({startUtc:new Date(s).toISOString(),endUtc:new Date(e).toISOString()}));
    for(const seg of segments){
     const a=Date.parse(seg.startUtc),b=Date.parse(seg.endUtc);
     for(let t=Date.parse(day(a)+"T00:00:00.000Z");t<b;t+=D)service.add(day(t));
     for(let t=Date.parse(day(a)+"T00:00:00.000Z");t<=b+48*H;t+=D)outcome.add(day(t));
    }
    for(const part of partitionP5F8ServiceSegments({segments},240)){
     for(const offset of [24*H,6*H,1.5*H])for(let t=Date.parse(part.partStartUtc)-offset-step;t<Date.parse(part.partEndUtc)-offset-step;t+=step){
      get(day(t))[part.partitionIndex===1?cats[0]:cats[1]]+=8;templates+=4;
     }
    }
   }
   for(const d of service)get(d)[cats[3]]=16;
   for(const d of outcome)get(d)[cats[4]]=640;
   const totals=zero();let peak=0;
   for(const row of rows.values()){
    row[cats[2]]=2*Math.ceil((row[cats[0]]+row[cats[1]])/20);
    row[cats[6]]=8;
    for(const k of cats)totals[k]+=row[k];
    peak=Math.max(peak,cats.reduce((n,k)=>n+row[k],0));
   }
   const total=cats.reduce((n,k)=>n+totals[k],0);
   need(templates===6144&&totals[cats[0]]+totals[cats[1]]===12288,"SOURCE_TEMPLATE_ACCOUNTING");
   scenarios.push(Object.defineProperty({orderMask:mask,templates,chargeDates:rows.size,categories:totals,totalUnits:total,peakDayUnits:peak,withinHistoricalCandidateCaps:peak<=1900&&total+1000<=49468},"privateDailyRows",{value:[...rows].sort(([a],[b])=>a.localeCompare(b)).map(([chargeDayUtc,categories])=>({chargeDayUtc,categories})),enumerable:false}));
  }
  const range=k=>({min:Math.min(...scenarios.map(s=>s[k])),max:Math.max(...scenarios.map(s=>s[k]))});
  return Object.freeze({status:"CYCLE2_HISTORICAL_COST_SENSITIVITY_NOT_BUDGET_AUTHORITY",geometrySha256:expectedGeometrySha256,frameSha256:frame.frameSha256,frameObservedAtUtc:frame.observedAtUtc,assumptions:{rangeMinutes:240,refreshMinutes:15,leadSeconds:900,unitsPerGet:2,physicalGetsPerRefresh:1,retryReserveFraction:0.1,validationUnitsPerServiceDate:16,outcomeUnitsPerTailDate:640,outcomeTailHours:48,diagnosticUnitsPerChargeDate:8,cycleCeilingUnits:49468,protectedFloorUnits:1000,dailyCeilingUnits:1900},scenarioCount:scenarios.length,withinHistoricalCandidateCaps:scenarios.filter(s=>s.withinHistoricalCandidateCaps).length,totalUnits:range("totalUnits"),peakDayUnits:range("peakDayUnits"),chargeDates:range("chargeDates"),scenarios,seedSelected:false,independentSeedWitnessVerified:false,currentQuotaVerified:false,providerRightsVerified:false,budgetApproved:false,calendarSigned:false,paidGo:false,providerCalls:0,databaseWrites:0});
 }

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
 assertCycleTwoMatchedTreatments(envelope.days);
 // The budget calculator sees the same exact contrast and calendar as the
 // compiler; reject role/pair drift even when aggregate cost is unchanged.
 need(Array.isArray(stage.calendarDays)&&stage.calendarDays.length===31&&Array.isArray(stage.slotBudgetInput.calendarDays)&&stage.slotBudgetInput.calendarDays.length===31,"TREATMENT_CALENDAR_COUNT");
 for(let i=0;i<31;i++){
  const d=envelope.days[i],a=stage.calendarDays[i],b=stage.slotBudgetInput.calendarDays[i],pair=d.pairId===null?null:"pair_00"+d.pairId.slice(5);
  for(const row of [a,b])need(row?.pairId===pair&&row.crossoverPeriod===d.crossoverPeriod&&row.pairRole===d.pairRole&&row.drawType===(d.crossoverPeriod===2?"PAIR_REPLAY":"NEW_TEMPLATE"),"TREATMENT_CALENDAR_DRIFT");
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
