// One real prospective proposal, not independent review, paid authority,
// actual predecessor-tail certification or a live release. No source data.
import {createHash} from "node:crypto";
import {readFileSync,mkdirSync,writeFileSync,lstatSync,realpathSync,readdirSync,openSync,readSync,fstatSync,closeSync,constants} from "node:fs";
import {resolve,dirname,join,isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {buildCycleTwoTreatmentEnvelopeCandidate,previewCycleTwoBudgetOrders} from "./uv022-cycle2-native-plan-compiler.mjs";
import {verifyIndependentSeedWitness} from "../server/collection/cycle2-seed-witness.mjs";
import {verifyCalendarSignature} from "../server/collection/cycle2-calendar-signature.mjs";
import {compileP6UnsignedFutureSourceDayPlans} from "./uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts";
import {buildP5PrelaunchSlotBudgetEnvelope} from "./uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex"),digest=x=>hash(JSON.stringify(x));
const need=(x,c)=>{if(!x)throw Error("UV022_C2_REVIEW_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const other=["FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"];
const read=(root,p)=>JSON.parse(readFileSync(resolve(root,p),"utf8"));
export function buildActualCycleTwoReviewCandidate(root=process.cwd(),witnessAttestation=undefined,rightsReviewSha256=undefined,calendarSignature=undefined,currentRemainingProviderUnits=undefined,predecessorTail=undefined,paths={}){
 // A postponed calendar names its own dates, frame reading and seed record.
 const geometry=read(root,paths.geometry??"config/phase6b/cycle-02/unsigned-date-geometry.json"),frame=read(root,paths.frame??"checkpoints-progress/2026-12-25/S223_CYCLE2_OWNER_FRAME_READBACK.json"),seed=read(root,paths.seed??"config/phase6b/cycle-02/prospective-seed-REVIEW_ONLY.json");
 const originalBytes=readFileSync(join(root,"config/phase6b/cycle-01/phase6-source-day-01.json"));
 const originalBlob=createHash("sha1").update(Buffer.from("blob "+originalBytes.length+"\0")).update(originalBytes).digest("hex");
 need(originalBlob==="b8f8c82c47a47ef58d376cb516d9a3a7cac1dc59","ORIGINAL_PLAN_PIN");
 const original=JSON.parse(originalBytes.toString("utf8"));
 need(seed.schema==="travnr.phase6b.cycle2.prospective-seed-proposal.v1"&&seed.status==="PROPOSED_NOT_INDEPENDENTLY_WITNESSED_NO_GO"&&seed.frozenGeometrySha256===digest(geometry)&&seed.frameSha256===frame.frameSha256&&sha(seed.crossoverSeed)&&seed.independentSeedWitnessVerified===false&&seed.selectedUsingOutcomeOrCost===false&&seed.paidGo===false&&Number.isFinite(Date.parse(seed.asOfUtc))&&Date.parse(seed.asOfUtc)>=Date.parse(frame.observedAtUtc),"SEED_SCOPE");
 // rightsApproved reuses the real, owner-confirmed provider rights review
 // (the same document S254 confirmed as the final basis for G10) only if
 // the caller supplies its exact current digest and it matches on disk.
 // This never decides on its own that the review covers Cycle 2's usage.
 let rightsApproved=false;
 if(rightsReviewSha256!==undefined){
  need(sha(rightsReviewSha256),"RIGHTS_REVIEW_DIGEST_SHAPE");
  const rightsBytes=readFileSync(join(root,"CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md"));
  rightsApproved=hash(rightsBytes)===rightsReviewSha256;
 }
 let independentSeedWitnessVerified=false,witnessFingerprintSha256=null;
 if(witnessAttestation!==undefined){
  const w=verifyIndependentSeedWitness({seed,geometrySha256:seed.frozenGeometrySha256,frameSha256:seed.frameSha256,witnessPublicKeyPem:witnessAttestation.witnessPublicKeyPem,witnessSignatureBase64:witnessAttestation.witnessSignatureBase64,excludedSignerFingerprints:witnessAttestation.excludedSignerFingerprints});
  independentSeedWitnessVerified=w.status==="SEED_WITNESS_SIGNATURE_VERIFIED_NO_GO";witnessFingerprintSha256=w.witnessFingerprintSha256;
 }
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
 // quotaVerified reuses the real planned total this study already computed
 // (selected.totalUnits) against a real remaining-units figure the caller
 // read off the provider's own dashboard -- never a provider call made by
 // this script, and never a guess at what "enough" means.
 let currentQuotaVerified=false;
 if(currentRemainingProviderUnits!==undefined){
  need(Number.isInteger(currentRemainingProviderUnits)&&currentRemainingProviderUnits>=0&&currentRemainingProviderUnits<=60000,"REMAINING_UNITS_SHAPE");
  currentQuotaVerified=currentRemainingProviderUnits>=selected.totalUnits;
 }
 // predecessorAuthorityTailVerified is true only when the caller supplies a
 // real clock reading AND the predecessor authority's active-until time, and
 // both are at or after Cycle 1's last service end. This is the same tail rule
 // the plan compiler enforces (PREDECESSOR_TAIL). The reading may not be in the
 // future; the script itself never reads a database or the network.
 let predecessorAuthorityTailVerified=false;
 if(predecessorTail!==undefined){
  const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
  need(predecessorTail&&iso(predecessorTail.observedAtUtc)&&iso(predecessorTail.activeAuthorityUntilUtc),"PREDECESSOR_TAIL_SHAPE");
  const end=Date.parse(geometry.cycle1LastServiceEndUtc),seen=Date.parse(predecessorTail.observedAtUtc);
  need(seen<=Date.now()+60000,"PREDECESSOR_TAIL_FUTURE_READING");
  predecessorAuthorityTailVerified=seen>=end&&Date.parse(predecessorTail.activeAuthorityUntilUtc)>=end;
  // S275 owner amendment: Cycle 1 abandoned by owner decision. The tail is
  // also satisfied when the owner's declaration is dated at or before this
  // reading AND the predecessor authority row was actually read as disabled
  // (no overlapping authority can exist). Never inferred, never defaulted.
  if(!predecessorAuthorityTailVerified&&predecessorTail.cycle1AuthorityEnabledRead===false&&iso(predecessorTail.ownerAbandonmentDeclaredAtUtc)){
   const d=Date.parse(predecessorTail.ownerAbandonmentDeclaredAtUtc);
   predecessorAuthorityTailVerified=d<=seen;
  }
 }
 const manifestDraft={schema:"travnr.phase6b.cycle2.unsigned-study-manifest-draft.v1",status:"REVIEW_ONLY",calendarDraftSha256:digest(calendarDraft),configDraftSha256:digest(configDraft),frameSha256:frame.frameSha256,geometrySha256:seed.frozenGeometrySha256,rightsApproved,quotaVerified:currentQuotaVerified,predecessorAuthorityTailVerified,independentSeedWitnessVerified,witnessFingerprintSha256,paidGo:false};
 // calendarSigned reflects a real signature over the exact calendar draft
 // and manifest digests, never a decision about who may sign it.
 let calendarSigned=false,calendarSignerFingerprintSha256=null;
 if(calendarSignature!==undefined){
  const c=verifyCalendarSignature({calendarDraftSha256:digest(calendarDraft),manifestSha256:digest(manifestDraft),signerPublicKeyPem:calendarSignature.signerPublicKeyPem,signatureBase64:calendarSignature.signatureBase64,excludedSignerFingerprints:calendarSignature.excludedSignerFingerprints});
  calendarSigned=c.status==="CALENDAR_SIGNATURE_VERIFIED_NO_GO";calendarSignerFingerprintSha256=c.signerFingerprintSha256;
 }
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
 const receipt={status:"ACTUAL_CYCLE2_UNSIGNED_NATIVE_REVIEW_CANDIDATE_NO_GO",parentDays:31,splits:{train:20,validation:5,test:6},templates:6144,horizonCounts,selectedOrderMask:mask,firstRequestUtc:new Date(earliest).toISOString(),historicalBudgetUnits:selected.totalUnits,peakDayUnits:selected.peakDayUnits,chargeDates:selected.chargeDates,ordinaryAirportSelectionsCreated:0,independentSeedWitnessVerified,witnessFingerprintSha256,predecessorAuthorityTailVerified,providerRightsVerified:rightsApproved,currentQuotaVerified,calendarSigned,calendarSignerFingerprintSha256,paidGo:false,providerCalls:0,databaseWrites:0};
 return {receipt,manifestDraft,calendarDraft,configDraft,stage,envelope,timing,budget,files:result.files};
}
const manifestName="UNSIGNED_REVIEW_MANIFEST.json";
const draftKeys=["manifestDraft","calendarDraft","configDraft","stage","envelope","timing","budget"];
function expectedReviewFiles(x){
 const files=new Map(x.files.map(f=>["phase6-source-day-"+String(f.runDayIndex).padStart(2,"0")+".json",Buffer.from(f.bytes)]));
 for(const k of draftKeys)files.set(k+"-REVIEW_ONLY.json",Buffer.from(JSON.stringify(x[k])));
 need(files.size===38,"EXPECTED_FILE_COUNT");
 return files;
}
function reviewTime(x,observedAtUtc){
 const now=Date.parse(observedAtUtc);
 need(Number.isFinite(now)&&new Date(now).toISOString()===observedAtUtc&&now>=Date.parse(x.calendarDraft.seed.asOfUtc),"OBSERVATION_CLOCK");
 return {now,prospective:x.envelope.days.every(d=>Date.parse(d.latestPermittedEarlyDrawUtcInclusive)>now)&&Date.parse(x.receipt.firstRequestUtc)>now};
}
// Rebuild from the branch's frozen inputs, not from a package's self-reported
// digests. Verify exact file set and bytes; even a rewritten manifest cannot
// make an altered plan match. Verification never supplies independent trust.
export function verifyActualCycleTwoReviewCandidate(directory,root=process.cwd(),observedAtUtc=new Date().toISOString()){
 const x=buildActualCycleTwoReviewCandidate(root),current=reviewTime(x,observedAtUtc);
 need(isAbsolute(directory)&&resolve(directory)===directory&&realpathSync(directory)===directory&&lstatSync(directory).isDirectory(),"REVIEW_DIRECTORY");
 const expected=expectedReviewFiles(x),names=readdirSync(directory).sort();
 need(JSON.stringify(names)===JSON.stringify([...expected.keys(),manifestName].sort()),"REVIEW_FILE_SET");
 const readExact=(name,size)=>{
  let fd;
  try{
   fd=openSync(join(directory,name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
   const before=fstatSync(fd);
   need(before.isFile()&&before.nlink===1&&before.size===size&&before.uid===process.getuid(),"REVIEW_FILE_METADATA");
   const buf=Buffer.alloc(size),extra=Buffer.alloc(1);
   let offset=0;
   while(offset<size){const n=readSync(fd,buf,offset,size-offset,null);need(n>0,"REVIEW_FILE_SHORT");offset+=n}
   need(readSync(fd,extra,0,1,null)===0,"REVIEW_FILE_GROWTH");
   const after=fstatSync(fd);
   need(after.size===before.size&&after.mtimeMs===before.mtimeMs&&after.ctimeMs===before.ctimeMs,"REVIEW_FILE_CHANGED");
   return buf;
  }finally{if(fd!==undefined)closeSync(fd)}
 };
 const entries=[...expected].map(([name,bytes])=>({name,sha256:hash(bytes)}));
 // The sole variable in the canonical manifest is its actual materialization
 // timestamp. Read its fixed-width representation, then rebuild all fields.
 const sample=Buffer.from(JSON.stringify({...x.receipt,observedAtUtc,files:entries}));
 const raw=readExact(manifestName,sample.length),manifest=JSON.parse(raw.toString("utf8"));
 const written=reviewTime(x,manifest.observedAtUtc);
 need(written.prospective&&written.now<=current.now,"MANIFEST_TIME");
 need(raw.equals(Buffer.from(JSON.stringify({...x.receipt,observedAtUtc:manifest.observedAtUtc,files:entries}))),"MANIFEST_BYTES");
 for(const [name,bytes] of expected)need(readExact(name,bytes.length).equals(bytes),"REVIEW_FILE_BYTES");
 return Object.freeze({status:current.prospective?"CYCLE2_REVIEW_BYTES_MATCH_NOT_AUTHORIZED":"CYCLE2_ARCHIVED_REVIEW_BYTES_MATCH_ELAPSED_NO_GO",manifestSha256:hash(raw),filesVerified:39,parentDays:31,templates:6144,prospective:current.prospective,independentReviewVerified:false,calendarSigned:false,providerCalls:0,databaseWrites:0,paidGo:false});
}

export function writeActualCycleTwoReviewCandidate(outputDirectory,root=process.cwd(),observedAtUtc=new Date().toISOString()){
 const x=buildActualCycleTwoReviewCandidate(root);
 need(reviewTime(x,observedAtUtc).prospective,"ELAPSED_DRAW_OR_REQUEST");
 need(isAbsolute(outputDirectory)&&resolve(outputDirectory)===outputDirectory,"OUTPUT_PATH");
 const parent=dirname(outputDirectory),st=lstatSync(parent);
 need(st.isDirectory()&&!st.isSymbolicLink()&&realpathSync(parent)===parent&&(st.mode&0o077)===0&&st.uid===process.getuid(),"PRIVATE_PARENT");
 mkdirSync(outputDirectory,{mode:0o700});const entries=[];
 const write=(name,bytes)=>{writeFileSync(join(outputDirectory,name),bytes,{flag:"wx",mode:0o600});entries.push({name,sha256:hash(bytes)})};
 for(const [name,bytes] of expectedReviewFiles(x))write(name,bytes);
 const manifest={...x.receipt,observedAtUtc,files:entries};
 writeFileSync(join(outputDirectory,"UNSIGNED_REVIEW_MANIFEST.json"),JSON.stringify(manifest),{flag:"wx",mode:0o600});
 const verified=verifyActualCycleTwoReviewCandidate(outputDirectory,root,observedAtUtc);
 return {...x.receipt,materializedFiles:entries.length+1,manifestSha256:verified.manifestSha256};
}
// A prospective deadline elapsing must hold package generation, not
// poison all future unrelated offline regression jobs. Rebuild and validate
// the original metadata even on the elapsed path; never regenerate it.
export function materializeCycleTwoReviewForCi(directory,root=process.cwd(),observedAtUtc=new Date().toISOString()){
 const x=buildActualCycleTwoReviewCandidate(root);
 if(!reviewTime(x,observedAtUtc).prospective)return Object.freeze({status:"CYCLE2_REVIEW_GENERATION_HELD_ELAPSED_NO_GO",materializedFiles:0,paidGo:false,providerCalls:0,databaseWrites:0});
 return writeActualCycleTwoReviewCandidate(directory,root,observedAtUtc);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const mode=process.argv.length===3?"--write":process.argv[2];
  need((process.argv.length===3||process.argv.length===4&&["--verify","--ci-materialize"].includes(mode))&&!["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY"].some(k=>process.env[k]),"OFFLINE_ONLY");
  const directory=process.argv.at(-1);
  console.log(JSON.stringify(mode==="--verify"?verifyActualCycleTwoReviewCandidate(directory):mode==="--ci-materialize"?materializeCycleTwoReviewForCi(directory):writeActualCycleTwoReviewCandidate(directory)));
 }catch(e){console.error(/^UV022_C2_REVIEW_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_C2_REVIEW_HELD");process.exitCode=2}
}
