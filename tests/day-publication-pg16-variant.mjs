// Builds the database test for scripts/uv022-day-publication.mjs from the
// ported atomic-day test: same fixture, same real SQL, then the branch runner
// prepares and publishes the day from the stored values alone.
//   node tests/day-publication-pg16-variant.mjs <output.test.ts>
import {readFileSync,writeFileSync} from "node:fs";

const source=readFileSync(new URL("../tests-producer/phase5_stage9_v0082_atomic_segmented_pg16_v39.test.ts",import.meta.url),"utf8");
const marker=' it("prepares exact 96 queries + 96 V0082 BASE/SPLIT partitions atomically"';
const parts=source.split(marker);
if(parts.length!==2)throw Error("FIXTURE_MARKER_CHANGED");

const added=String.raw` it("the branch day runner prepares and publishes the due day from stored values, once",async()=>{
  const p=JSON.parse(runtimeProducer.policyBytes.toString("utf8"));
  const sha256=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
  const readerLogin="phase6_private_reader_login_ci_pipeline",publisherLogin="phase6_private_publisher_login_ci_pipeline";
  const pair=()=>generateKeyPairSync("ed25519");
  const daily=pair(),query=pair(),registry=pair();
  const pem=(k:any)=>k.publicKey.export({type:"spki",format:"pem"}).toString();
  const fp=(k:any)=>sha256(k.publicKey.export({type:"spki",format:"der"}));
  const wire=(k:any)=>Buffer.from(k.privateKey.export({type:"pkcs8",format:"pem"})).toString("base64");
  // Days 2..31 of the fixture are far in the future and must stay untouched.
  const files=p.dayPlanSha256s.map((d:any)=>({runDayIndex:d.runDayIndex,sha256:d.sha256,
   bytes:d.runDayIndex===1?runtimeProducer.dayPlanBytes:
    Buffer.from(JSON.stringify({runDayIndex:d.runDayIndex,templates:[{scheduledRequestUtc:iso(Date.now()+40*24*H)}]}))}));
  const signing=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-source-review-policy.v1",
   approvedCodeSha:p.approvedCodeSha,manifestSha256:p.manifestSha256,calendarSha256:p.calendarSha256,
   configSha256:p.configSha256,frameSha256:p.frameSha256,releaseSha256:p.releaseSha256,rightsSha256:p.rightsSha256,
   providerContractSha256:p.providerContractSha256,...typedBudget,reviewedCategoryBudgetSha256:p.reviewedCategoryBudgetSha256,
   expectedPrepareRole:USER,validFromUtc:p.validFromUtc,validUntilUtc:p.validUntilUtc,maximumReviewRetentionHours:96,
   maxQueriesPerDay:384,queryReviewerFingerprintSha256:fp(query),registryReviewerFingerprintSha256:fp(registry),
   delegatedAutomatedSourceSigningApproved:true,
   conditionalServicePolicy:{schema:"v39.phase5.conditional-source-signing-policy.v1",protocolSha256:"0".repeat(64),
    effectiveUtc:p.validFromUtc,firstEligibleRunDayIndex:1,reviewedConditionalServiceScope:true}}));
  // A real package carries the no-leg-ID rules; publication refuses one without.
  const dailyBytes=Buffer.from(JSON.stringify({...p,conditionalPreFeatureReview:{approved:true},nativeLaterReview:{approved:true}}));
  const transport=Buffer.from(JSON.stringify({schema:"v39.phase6.approved-nonpaid-source-transport-trust.v1",
   independentTransportAndSigningScopeApproved:true,reviewedMainSha:p.approvedCodeSha,
   dailyPolicySha256:sha256(dailyBytes),signingPolicySha256:sha256(signing),
   expectedReaderSessionLogin:readerLogin,expectedPublisherSessionLogin:publisherLogin,
   dailyReviewerFingerprintSha256:fp(daily),dailyReviewerPublicKeyPem:pem(daily),
   maximumDailyReviewRetentionHours:96,minimumPreparationLeadMinutes:30,maximumPreparationLookaheadMinutes:2880}));
  const stored=(name:string,b:Buffer)=>({[name+"_BASE64"]:b.toString("base64"),[name+"_SHA256"]:sha256(b)});
  const env:any={...stored("P6_NONPAID_DAILY_POLICY",dailyBytes),
   ...stored("P6_NONPAID_SIGNING_POLICY",signing),...stored("P6_NONPAID_TRANSPORT_TRUST",transport),
   P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify({independentStudyTrustPinsApproved:true,
    expectedReaderSessionLogin:readerLogin,reviewedCodeSha:p.approvedCodeSha,manifestSha256:p.manifestSha256,
    calendarSha256:p.calendarSha256,releaseSha256:p.releaseSha256,rightsSha256:p.rightsSha256,
    dayReviewerFingerprintSha256:fp(registry),dayReviewerPublicKeyPem:pem(registry),
    queryReviewerFingerprintSha256:fp(query),queryReviewerPublicKeyPem:pem(query)})).toString("base64"),
   P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64:wire(daily),P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64:wire(query),
   P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:wire(registry)};
  const stage={files,input:{manifestSha256:p.manifestSha256},stageSha256:p.releaseSha256};
  const reader=new Client({connectionString:"postgresql://"+readerLogin+":ci-only-source-reader@localhost:5432/neondb?sslmode=disable"});
  const publisher=new Client({connectionString:"postgresql://"+publisherLogin+":ci-only-source-publisher@localhost:5432/neondb?sslmode=disable"});
  await reader.connect();await publisher.connect();
  try{
   await reader.query("SET ROLE phase6_private_frozen_reader_v39");
   await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
   const clients={prepare:writer,reader,publisher};
   const {runDayPublication}=await import("../scripts/uv022-day-publication.mjs");
   const checked=await runDayPublication({env,mode:"check",stage,clients});
   expect([checked.status,checked.dueDays,checked.lostDays]).toEqual(["DAY_DUE_NOT_WRITTEN",[1],[]]);
   expect(await counts()).toEqual({q:0,p:0,a:0,o:0});
   const done=await runDayPublication({env,mode:"publish",stage,clients});
   expect([done.status,done.runDayIndex,done.verifiedPreparedQueryCount,done.verifiedQueryCount,done.providerCalls,done.phase6PaidGo])
    .toEqual(["SOURCE_DAY_SIGNED_PUBLISHED_AND_READ_BACK_NO_PAID_GO",1,96,96,0,false]);
   expect(await counts()).toEqual({q:96,p:96,a:0,o:0});
   const again=await runDayPublication({env,mode:"publish",stage,clients});
   expect([again.status,again.publishedDays]).toEqual(["NO_DAY_DUE",1]);
  }finally{await publisher.end();await reader.end();}
 },90_000);
});
`;
writeFileSync(process.argv[2],parts[0]+added);
