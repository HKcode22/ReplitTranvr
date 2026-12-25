// One real prospective proposal, not independent review, paid authority,
// actual predecessor-tail certification or a live release. No source data.
import {createHash} from "node:crypto";
import {readFileSync,mkdirSync,writeFileSync,lstatSync,realpathSync} from "node:fs";
import {resolve,dirname,join,isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {buildCycleTwoTreatmentEnvelopeCandidate,previewCycleTwoBudgetOrders} from "./uv022-cycle2-native-plan-compiler.mjs";
import {compileP6UnsignedFutureSourceDayPlans} from "./uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts";
import {buildP5PrelaunchSlotBudgetEnvelope} from "./uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex"),digest=x=>hash(JSON.stringify(x));
const need=(x,c)=>{if(!x)throw Error("UV022_C2_REVIEW_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const other=["FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"];
const read=(root,p)=>JSON.parse(readFileSync(join(root,p),"utf8"));
export function buildActualCycleTwoReviewCandidate(root=process.cwd()){
 const geometry=read(root,"config/phase6b/cycle-02/unsigned-date-geometry.json"),frame=read(root,"checkpoints-progress/2026-12-25/S223_CYCLE2_OWNER_FRAME_READBACK.json"),seed=read(root,"config/phase6b/cycle-02/prospective-seed-REVIEW_ONLY.json");
 const originalBytes=readFileSync(join(root,"config/phase6b/cycle-01/phase6-source-day-01.json"));
 const originalBlob=createHash("sha1").update(Buffer.from("blob "+originalBytes.length+"\0")).update(originalBytes).digest("hex");
 need(originalBlob==="b8f8c82c47a47ef58d376cb516d9a3a7cac1dc59","ORIGINAL_PLAN_PIN");
 const original=JSON.parse(originalBytes.toString("utf8"));
 need(seed.schema==="travnr.phase6b.cycle2.prospective-seed-proposal.v1"&&seed.status==="PROPOSED_NOT_INDEPENDENTLY_WITNESSED_NO_GO"&&seed.frozenGeometrySha256===digest(geometry)&&seed.frameSha256===frame.frameSha256&&sha(seed.crossoverSeed)&&seed.independentSeedWitnessVerified===false&&seed.selectedUsingOutcomeOrCost===false&&seed.paidGo===false&&Number.isFinite(Date.parse(seed.asOfUtc))&&Date.parse(seed.asOfUtc)>=Date.parse(frame.observedAtUtc),"SEED_SCOPE");
 const envelope=buildCycleTwoTreatmentEnvelopeCandidate({geometry,expectedGeometrySha256:seed.frozenGeometrySha256,crossoverSeed:seed.crossoverSeed});
 const mask=envelope.days.filter(d=>d.crossoverPeriod===1&&d.pairRole==="alternative").reduce((n,d)=>n|(1<<(Number(d.pairId.slice(5))-1)),0);
 // Budget sensitivity was calculated for every order BEFORE this single
 // prospective seed; use the selected order, never optimize it for cost.
 const sensitivity=previewCycleTwoBudgetOrders({geometry,expectedGeometrySha256:seed.frozenGeometrySha256,frame}),selected=sensitivity.scenarios[mask];
 need(selected.orderMask===mask&&selected.withinHistoricalCandidateCaps&&Array.isArray(selected.privateDailyRows)&&selected.privateDailyRows.length===selected.chargeDates,"HISTORICAL_BUDGET");
 const timingBasis={sourceGitBlobSha1:originalBlob,reviewedRefreshTiming:original.reviewedRefreshTiming,maxResponseAndPersistSeconds:original.templates[0].maxResponseAndPersistSeconds,minimumPreparationLeadMinutes:30,status:"HISTORICAL_TIMING_ASSUMPTIONS_NOT_SUCCESSOR_APPROVAL"};
 need(original.templates.every(t=>t.maxResponseAndPersistSeconds===timingBasis.maxResponseAndPersistSeconds&&t.apiUnitsPerAttempt===2&&t.maxAttempts===1)&&original.reviewedSegmentedSource.verifiedProviderMaxRangeMinutes===240&&sha(original.reviewedSegmentedSource.reviewedProviderRangeEvidenceSha256),"HISTORICAL_TIMING");
 const timing={timingEvidenceSha256:digest(timingBasis),maxPopulationStalenessSeconds:timingBasis.reviewedRefreshTiming.maxPopulationStalenessSeconds,maxSchedulerSlipSeconds:timingBasis.reviewedRefreshTiming.maxSchedulerSlipSeconds,maxResponseAndPersistSeconds:timingBasis.maxResponseAndPersistSeconds,minimumPreCommitMarginSeconds:timingBasis.reviewedRefreshTiming.minimumPreCommitMarginSeconds,minimumPreparationLeadMinutes:30};
 const calendarDays=envelope.days.map(d=>({runDayIndex:d.runDayIndex,startUtc:d.startUtc,timeClass:d.utcSlot,utcSlot:d.utcSlot.slice(0,2),partition:d.partition,windowShape:d.windowShape,pairId:d.pairId===null?null:"pair_00"+d.pairId.slice(5),crossoverPeriod:d.crossoverPeriod,pairRole:d.pairRole,drawType:d.crossoverPeriod===2?"PAIR_REPLAY":"NEW_TEMPLATE",pairAirportSet:d.pairedAirportCandidates===null?null:Object.fromEntries(Object.entries(d.pairedAirportCandidates).map(([k,icao])=>[k,{icao}]))}));
 const calendarDraft={schema:"travnr.phase6b.cycle2.unsigned-calendar-draft.v1",status:"REVIEW_ONLY",seed,calendarDays};
 const configDraft={schema:"travnr.phase6b.cycle2.historical-config-draft.v1",status:"REVIEW_ONLY",timingBasis,costAssumptions:sensitivity.assumptions,providerRangeEvidenceSha256:original.reviewedSegmentedSource.reviewedProviderRangeEvidenceSha256,frameSha256:frame.frameSha256};
 const manifestDraft={schema:"travnr.phase6b.cycle2.unsigned-study-manifest-draft.v1",status:"REVIEW_ONLY",calendarDraftSha256:digest(calendarDraft),configDraftSha256:digest(configDraft),frameSha256:frame.frameSha256,geometrySha256:seed.frozenGeometrySha256,rightsApproved:false,quotaVerified:false,predecessorAuthorityTailVerified:false,independentSeedWitnessVerified:false,paidGo:false};
 const restOtherByUtcDate=selected.privateDailyRows.map(({chargeDayUtc,categories})=>({chargeDayUtc,dailyRestCeilingUnits:1900,categories:Object.fromEntries(other.map(k=>[k,categories[k]]))}));
 const explicitOtherOnlyChargeDates=selected.privateDailyRows.filter(r=>r.categories.FIDS_BASE_UNITS+r.categories.FIDS_SPLIT_UNITS===0).map(r=>r.chargeDayUtc);
 const slotBudgetInput={schema:"v39.phase5.prelaunch-slot-budget-input.v1",manifestSha256:digest(manifestDraft),calendarSha256:digest(calendarDraft),configSha256:digest(configDraft),frameSha256:frame.frameSha256,providerRangeEvidenceSha256:configDraft.providerRangeEvidenceSha256,timingEvidenceSha256:timing.timingEvidenceSha256,providerMaxRangeMinutes:240,refreshEveryMinutes:15,physicalGetsPerRefreshUpperBound:1,getLeadSeconds:900,apiUnitsPerPhysicalGet:2,cycleRestCeilingUnits:49468,protectedRestFloorUnits:1000,asOfUtc:seed.asOfUtc,calendarDays,restOtherByUtcDate,explicitOtherOnlyChargeDates};
 const budget=buildP5PrelaunchSlotBudgetEnvelope(slotBudgetInput);
 need(budget.cycleSourceUnits+budget.cycleOtherUnits===selected.totalUnits&&budget.utcCategoryRows.length===selected.chargeDates,"NATIVE_BUDGET_PARITY");
 const stage={manifestSha256:slotBudgetInput.manifestSha256,calendarSha256:slotBudgetInput.calendarSha256,configSha256:slotBudgetInput.configSha256,frameSha256:slotBudgetInput.frameSha256,calendarDays,expectedSignedCalendarRowsSha256:digest(calendarDays),slotBudgetInput,expectedSignedSlotEnvelopeSha256:budget.prelaunchEnvelopeSha256};
 const result=compileP6UnsignedFutureSourceDayPlans({stage,envelope,timing,expectedStageInputSha256:digest(stage),expectedShapeEnvelopeSha256:envelope.shapeEnvelopeSha256,expectedTimingJsonSha256:digest(timing)});
 // This planning buffer is NOT the independently verified active tail.
 const planningTail=Date.parse(geometry.cycle1LastServiceEndUtc)+48*3600000;
 const horizonCounts={"T-24h":0,"T-6h":0,"T-90m":0};let earliest=Infinity;
 for(const f of result.files){
  need(hash(f.bytes)===f.sha256,"PLAN_DIGEST");
  for(const q of JSON.parse(f.bytes).templates){
   need(Object.hasOwn(horizonCounts,q.horizon)&&Date.parse(q.scheduledRequestUtc)>=planningTail,"PLANNING_TAIL");
   horizonCounts[q.horizon]++;earliest=Math.min(earliest,Date.parse(q.scheduledRequestUtc));
  }
 }
 need(result.files.length===31&&result.totalPlannedQueries===6144&&Object.values(horizonCounts).every(n=>n===2048)&&result.costEnvelopeSha256===budget.prelaunchEnvelopeSha256&&result.phase6PaidGo===false&&result.ordinaryAirportSelectionsCreated===0,"NATIVE_PLAN_COUNTS");
 const receipt={status:"ACTUAL_CYCLE2_UNSIGNED_NATIVE_REVIEW_CANDIDATE_NO_GO",parentDays:31,splits:{train:20,validation:5,test:6},templates:6144,horizonCounts,selectedOrderMask:mask,firstRequestUtc:new Date(earliest).toISOString(),historicalBudgetUnits:selected.totalUnits,peakDayUnits:selected.peakDayUnits,chargeDates:selected.chargeDates,ordinaryAirportSelectionsCreated:0,independentSeedWitnessVerified:false,predecessorAuthorityTailVerified:false,providerRightsVerified:false,currentQuotaVerified:false,calendarSigned:false,paidGo:false,providerCalls:0,databaseWrites:0};
 return {receipt,manifestDraft,calendarDraft,configDraft,stage,envelope,timing,budget,files:result.files};
}
export function writeActualCycleTwoReviewCandidate(outputDirectory,root=process.cwd(),observedAtUtc=new Date().toISOString()){
 const x=buildActualCycleTwoReviewCandidate(root),now=Date.parse(observedAtUtc);
 need(Number.isFinite(now)&&new Date(now).toISOString()===observedAtUtc&&x.envelope.days.every(d=>Date.parse(d.latestPermittedEarlyDrawUtcInclusive)>now)&&Date.parse(x.receipt.firstRequestUtc)>now,"ELAPSED_DRAW_OR_REQUEST");
 need(isAbsolute(outputDirectory)&&resolve(outputDirectory)===outputDirectory,"OUTPUT_PATH");
 const parent=dirname(outputDirectory),st=lstatSync(parent);
 need(st.isDirectory()&&!st.isSymbolicLink()&&realpathSync(parent)===parent&&(st.mode&0o077)===0&&st.uid===process.getuid(),"PRIVATE_PARENT");
 mkdirSync(outputDirectory,{mode:0o700});const entries=[];
 const write=(name,bytes)=>{writeFileSync(join(outputDirectory,name),bytes,{flag:"wx",mode:0o600});entries.push({name,sha256:hash(bytes)})};
 for(const f of x.files)write("phase6-source-day-"+String(f.runDayIndex).padStart(2,"0")+".json",f.bytes);
 for(const k of ["manifestDraft","calendarDraft","configDraft","stage","envelope","timing","budget"])write(k+"-REVIEW_ONLY.json",JSON.stringify(x[k]));
 const manifest={...x.receipt,observedAtUtc,files:entries};
 writeFileSync(join(outputDirectory,"UNSIGNED_REVIEW_MANIFEST.json"),JSON.stringify(manifest),{flag:"wx",mode:0o600});
 return {...x.receipt,materializedFiles:entries.length+1};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  need(process.argv.length===3&&!["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY"].some(k=>process.env[k]),"OFFLINE_ONLY");
  console.log(JSON.stringify(writeActualCycleTwoReviewCandidate(process.argv[2])));
 }catch(e){console.error(/^UV022_C2_REVIEW_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_C2_REVIEW_HELD");process.exitCode=2}
}
