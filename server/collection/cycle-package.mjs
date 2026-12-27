// The four documents day preparation and publication run under, built for any
// cycle from its staged rows, its compiled day plans, the airport frame and the
// PUBLIC halves of the reviewer keys. Pure and offline: nothing about a cycle is
// typed here, so the same input always gives the same bytes.
// The package is tied to the commit that staged the calendar, not to the running
// release, so a code fix never needs a new package.
import {createHash,createPublicKey} from "node:crypto";
import {productionActors} from "./roles.mjs";
import {loadPacketBPolicy,researchDigest} from "./packet.mjs";

const DAY=86400000;
const HEX=/^[0-9a-f]{64}$/;
const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_PACKAGE_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const publicPem=key=>createPublicKey(key).export({type:"spki",format:"pem"}).toString();
const fingerprint=key=>hash(createPublicKey(key).export({type:"spki",format:"der"}));

/** Every eligible airport in the frame plus the signed pair airports, grouped by timezone. */
export function airportTimezoneGroups(frameRows,calendarDays){
 need(Array.isArray(frameRows)&&frameRows.length>=4,"FRAME");
 const fixed=new Set(calendarDays.flatMap(d=>[d.anchorIcao,...Object.values(d.pairAirportSet??{}).map(a=>a.icao)]).filter(Boolean));
 const zones=new Map(),seen=new Set();
 for(const r of frameRows){
  const eligible=r.in_frame===true&&r.pre_eligible===true&&r.post_eligible===true&&!r.exclusion_reason;
  if(!eligible&&!fixed.has(r.icao))continue;
  const zone=r.airport_timezone;
  // An airport without a usable timezone is left out. If it is ever drawn, that
  // day holds with a named error and no query is built on a guessed clock.
  if(!/^[A-Z]{4}$/.test(r.icao??"")||typeof zone!=="string"||!zone)continue;
  need(!seen.has(r.icao),"FRAME_DUPLICATE");
  try{new Intl.DateTimeFormat("en-US",{timeZone:zone});}catch{continue;}
  seen.add(r.icao);
  if(!zones.has(zone))zones.set(zone,[]);
  zones.get(zone).push(r.icao);
 }
 need([...fixed].every(x=>seen.has(x)),"SIGNED_AIRPORT_WITHOUT_TIMEZONE");
 need(seen.size>=4&&seen.size<=2000&&zones.size<=500,"CATALOG_SIZE");
 return [...zones].sort(([a],[b])=>a<b?-1:1).map(([ianaTimezone,icaos])=>({ianaTimezone,icaos:icaos.sort()}));
}

/**
 * The stored Packet B field rules, reviewed again for one more cycle. Only the
 * manifest and rights digests change; nothing about what may be kept does.
 * The digests are all that leave the job, never the rules.
 */
export function cyclePreservationReview({storedPolicyBase64,manifestSha256,rightsSha256,neededUntilUtc,dailyPolicySha256}){
 const stored=JSON.parse(Buffer.from(storedPolicyBase64,"base64").toString("utf8"));
 loadPacketBPolicy(stored,stored.reviewSha256);
 need(Date.parse(stored.review.researchExpiryUtc)>Date.parse(neededUntilUtc),"RESEARCH_RETENTION_ENDS_BEFORE_THE_CYCLE");
 const review={...stored.review,manifestSha256,rightsSha256},reviewSha256=researchDigest(review);
 loadPacketBPolicy({...stored,review,reviewSha256},reviewSha256);
 // PRE runs without the paid switch under this approval, for this daily policy.
 const commitment=hash(JSON.stringify({schema:"v39.phase5b.conditional-derived-policy-commitment.v1",
  kind:"daily",side:"successor",digest:dailyPolicySha256}));
 return Object.freeze({P6_PHASE7_PRE_CYCLE_REVIEW_BASE64:Buffer.from(JSON.stringify(review)).toString("base64"),
  P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:reviewSha256,
  P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-preservation.commitment.v2:"+commitment});
}

export function buildCyclePackage({settings,input,stageSha256,costSha256,files,stagedCodeSha,frameRows,
 providerContractSha256,rightsSha256,reviewerKeys,readerLogin,publisherLogin}){
 const s=settings?.publication;
 need(s&&s.providerApiVersion&&s.fidsProtocolVersion,"SETTINGS_WITHOUT_PUBLICATION");
 need(/^[0-9a-f]{40}$/.test(stagedCodeSha??""),"NOTHING_IS_STAGED");
 need([stageSha256,costSha256,providerContractSha256,rightsSha256].every(x=>HEX.test(x??"")),"DIGEST");
 need(Array.isArray(files)&&files.length===31&&files.every((f,i)=>f.runDayIndex===i+1&&hash(f.bytes)===f.sha256),"DAY_PLANS");
 const slots=input.slotBudgetInput;
 const keys=Object.fromEntries(["daily","query","registry"].map(k=>[k,{fp:fingerprint(reviewerKeys?.[k]),pem:publicPem(reviewerKeys[k])}]));
 need(new Set(Object.values(keys).map(k=>k.fp)).size===3,"REVIEWER_KEYS_MUST_DIFFER");
 const starts=input.calendarDays.map(d=>Date.parse(d.startUtc));
 const study={approvedCodeSha:stagedCodeSha,manifestSha256:input.manifestSha256,calendarSha256:input.calendarSha256,
  configSha256:input.configSha256,frameSha256:input.frameSha256,releaseSha256:stageSha256,rightsSha256,providerContractSha256,
  // The staged budget is the cost upper bound (V0093), not a full query grid.
  budgetReleaseMode:"COST_UPPER_BOUND",reviewed31DaySourceRequestGridSha256:null,reviewedCostEnvelopeSha256:costSha256,
  reviewedCategoryBudgetSha256:costSha256,expectedPrepareRole:productionActors.PREPARE.group,
  validFromUtc:new Date(Math.min(...starts)-s.validDaysBeforeFirstStart*DAY).toISOString(),
  validUntilUtc:new Date(Math.max(...starts)+s.validDaysAfterLastStart*DAY).toISOString()};
 const daily={schema:"v39.phase6.delegated-daily-source-review-policy.v1",...study,
  maxQueriesPerDay:s.maxQueriesPerDay,dailyRestCeiling:s.dailyRestCeilingUnits,
  cycleRestCeiling:slots.cycleRestCeilingUnits,minimumProtectedFloor:slots.protectedRestFloorUnits,
  providerApiVersion:s.providerApiVersion,fidsProtocolVersion:s.fidsProtocolVersion,
  airportTimezoneGroups:airportTimezoneGroups(frameRows,input.calendarDays),
  dayPlanSha256s:files.map(({runDayIndex,sha256})=>({runDayIndex,sha256})),
  delegatedDailyPacketProductionApproved:true};
 const signing={schema:"v39.phase6.delegated-source-review-policy.v1",...study,
  maximumReviewRetentionHours:s.maximumReviewRetentionHours,maxQueriesPerDay:s.maxQueriesPerDay,
  queryReviewerFingerprintSha256:keys.query.fp,registryReviewerFingerprintSha256:keys.registry.fp,
  delegatedAutomatedSourceSigningApproved:true};
 const stableTrust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:readerLogin,
  reviewedCodeSha:stagedCodeSha,manifestSha256:input.manifestSha256,calendarSha256:input.calendarSha256,
  releaseSha256:stageSha256,rightsSha256,
  dayReviewerFingerprintSha256:keys.registry.fp,dayReviewerPublicKeyPem:keys.registry.pem,
  queryReviewerFingerprintSha256:keys.query.fp,queryReviewerPublicKeyPem:keys.query.pem};
 const dailyBytes=Buffer.from(JSON.stringify(daily)),signingBytes=Buffer.from(JSON.stringify(signing));
 need(dailyBytes.length<=35000&&signingBytes.length<=20000,"POLICY_TOO_LARGE");
 const transport={schema:"v39.phase6.approved-nonpaid-source-transport-trust.v1",
  independentTransportAndSigningScopeApproved:true,reviewedMainSha:stagedCodeSha,
  dailyPolicySha256:hash(dailyBytes),signingPolicySha256:hash(signingBytes),
  expectedReaderSessionLogin:readerLogin,expectedPublisherSessionLogin:publisherLogin,
  dailyReviewerFingerprintSha256:keys.daily.fp,dailyReviewerPublicKeyPem:keys.daily.pem,
  maximumDailyReviewRetentionHours:s.maximumReviewRetentionHours,
  minimumPreparationLeadMinutes:s.minimumPreparationLeadMinutes,
  maximumPreparationLookaheadMinutes:s.maximumPreparationLookaheadMinutes};
 need(/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(readerLogin??"")&&
  /^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(publisherLogin??""),"PRIVATE_LOGINS");
 const transportBytes=Buffer.from(JSON.stringify(transport));
 const document=(name,bytes)=>[[name+"_BASE64",bytes.toString("base64")],[name+"_SHA256",hash(bytes)]];
 return Object.freeze(Object.fromEntries([
  ...document("P6_NONPAID_DAILY_POLICY",dailyBytes),
  ...document("P6_NONPAID_SIGNING_POLICY",signingBytes),
  ...document("P6_NONPAID_TRANSPORT_TRUST",transportBytes),
  ["P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64",Buffer.from(JSON.stringify(stableTrust)).toString("base64")],
  ["V39_P5_MANIFEST_SHA256",input.manifestSha256],["V39_P5_CALENDAR_HASH",input.calendarSha256],
  ["V39_P5_CONFIG_HASH",input.configSha256],["V39_P5_FRAME_HASH",input.frameSha256],
  ["V39_P5_RELEASE_SHA256",stageSha256],["V39_P5_RIGHTS_SHA256",rightsSha256]
 ]));
}
