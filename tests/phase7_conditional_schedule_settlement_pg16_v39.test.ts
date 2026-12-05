/** Authentic existing Phase7 schema + actual V0116 on disposable PG16.
 * No provider access, production URL, new operational role or policy.
 * The three original SQL files are unchanged. A nonsuperuser schema owner
 * installs V0116, while independent restricted writers/readers prove the
 * resulting bytes and the existing due-only expiry boundary.
 */
import {beforeAll,afterAll,describe,it,expect} from "vitest";
import {Pool,Client} from "pg";
import {createHash,randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import {buildPhase7PairedDerivedCandidate} from "../server/lib/disruption/phase7PairedDerivedReleaseCandidate_v39";
import {validateDurableDerivedBundle,hashPhase7DurableCandidate,serializePhase7DurableCandidate,assertPhase7DerivedStorageActor,type Phase7DurableDerivedBundle,type Phase7DurableBundleApproval} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {validateP7ConditionalScheduleBundle,prepareP7StandaloneT6ConditionalPreDraft,type P7ConditionalScheduleBundle} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {createPhase7DerivedReleasePacket,serializePhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import {P7_NO_VERIFIED_LABEL} from "../server/lib/disruption/phase7FinalGroupAssembly_v39";
import type {Phase7DerivedReleaseContract,Phase6ReleaseHorizon} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ApprovedDerivedInput} from "../server/lib/disruption/phase7DerivedReleaseWriter_v39";
import {inspectV0116,installV0116Once} from "../scripts/v39_phase5b_v0116_owner_once_v39.mjs";
import {issueP6StandaloneT6PostReceipt,privateP6StandaloneT6ActualPostEnvelope,verifyP6StandaloneT6ActualPostEnvelope} from "../server/lib/disruption/phase6StandaloneT6PostReceiptProducer_v39";
import {settleP7StandaloneT6ConditionalSchedule} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {phase6StandaloneT6PostFixture} from "./fixtures/phase6_standalone_t6_post_fixture_v39";
import {receiveP6StandaloneT6PostReview} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {readP7RestrictedSourceClock} from "../server/lib/disruption/phase7ExactSourcePreProofProducer_v39";
import {addCanonicalFidsEnvelopeHashV39} from "../server/lib/disruption/fidsEnvelopeCanonical_v39";
import {p5V0083FuturePostReservationSha256,type P5ReviewedFuturePostOneGet} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";

const enabled=process.env.V39_P7_V0116_DISPOSABLE_PG16==="1";
const active=enabled?describe:describe.skip;
const ADMIN="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
const OWNER="neondb_owner",WRITER="phase7_bundle_writer_prod20261120",READER="phase7_bundle_reader_prod20261120",EXPIRY="p7_v0116_ci_expiry";
const local=(role:string)=>`postgresql://${role}:ci-only-v0116@localhost:5432/neondb?sslmode=disable`;
const TABLE="phase7_private.derived_release_bundle_v39";
const SQL_PATH="migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql";
const CATALOG_PATH="data-collection/phase5b/reviews/v0116_expected_catalog.json";
const sha=(s:string|Buffer)=>createHash("sha256").update(s).digest("hex");
const sql=readFileSync(SQL_PATH,"utf8");
/** The client always uses literal localhost. GitHub's published service port
 * forwards that connection to the service's Docker bridge address, so the
 * server reports its container IP. Accept it only after independently proving
 * the exact job's service container owns that IP and published localhost port.
 * No role/schema mutation occurs before this check. */
function requireDisposableServerAddress(host:string,env:NodeJS.ProcessEnv,inspect:(id:string)=>any=id=>JSON.parse(execFileSync("docker",["inspect","--format","{{json .NetworkSettings}}",id],{encoding:"utf8",timeout:5000,maxBuffer:32768}))){
 if(["127.0.0.1","::1"].includes(host))return;
 const id=env.V39_P7_V0116_SERVICE_CONTAINER_ID;
 if(env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||env.GITHUB_EVENT_NAME!=="pull_request"||
  env.GITHUB_JOB!=="conditional-v0116-owner-real-pg16"||env.V39_P7_V0116_DISPOSABLE_PG16!=="1"||env.DATABASE_URL!==ADMIN||
  !/^[a-f0-9]{64}$/.test(id??"")||!/^172\.(?:1[6-9]|2[0-9]|3[01])\.(?:[0-9]{1,3})\.(?:[0-9]{1,3})$/.test(host))
  throw Error("V0116_FIXTURE_SERVER_NOT_EXACT_LOCAL_SERVICE");
 const data=inspect(id!),networks=data?.Networks,ports=data?.Ports?.["5432/tcp"];
 if(!networks||typeof networks!=="object"||Array.isArray(networks)||Object.keys(networks).length!==1||
  Object.values(networks).some((n:any)=>n?.IPAddress!==host)||!Array.isArray(ports)||ports.length<1||ports.length>2||
  ports.some((p:any)=>p?.HostPort!=="5432"||!["0.0.0.0","127.0.0.1","::","::1"].includes(p.HostIp)))
  throw Error("V0116_FIXTURE_DOCKER_SERVICE_BINDING_DRIFT");
}
describe("V0116 disposable PG16 client-to-service identity boundary",()=>{
 const id="a".repeat(64),host="172.18.0.2",env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_EVENT_NAME:"pull_request",
  GITHUB_JOB:"conditional-v0116-owner-real-pg16",V39_P7_V0116_DISPOSABLE_PG16:"1",DATABASE_URL:ADMIN,V39_P7_V0116_SERVICE_CONTAINER_ID:id};
 const metadata={Networks:{github_ci_network:{IPAddress:host}},Ports:{"5432/tcp":[{HostIp:"0.0.0.0",HostPort:"5432"},{HostIp:"::",HostPort:"5432"}]}};
 it("accepts native loopback and the independently inspected exact published Docker service",()=>{
  for(const loopback of ["127.0.0.1","::1"])requireDisposableServerAddress(loopback,{},()=>{throw Error("native fixture does not inspect Docker")});
  let calls=0;requireDisposableServerAddress(host,env,container=>{calls++;expect(container).toBe(id);return metadata});expect(calls).toBe(1);
 });
 it("rejects remote hosts, unrelated jobs, wrong container IP and unmapped ports before schema creation",()=>{
  for(const changed of [{GITHUB_REPOSITORY:"other/repo"},{GITHUB_JOB:"other-job"},{GITHUB_EVENT_NAME:"push"},{V39_P7_V0116_SERVICE_CONTAINER_ID:""},{DATABASE_URL:ADMIN.replace("localhost","remote.example")}])
   expect(()=>requireDisposableServerAddress(host,{...env,...changed},()=>{throw Error("must reject before Docker") })).toThrow("SERVER_NOT_EXACT_LOCAL_SERVICE");
  expect(()=>requireDisposableServerAddress("203.0.113.2",env,()=>metadata)).toThrow("SERVER_NOT_EXACT_LOCAL_SERVICE");
  expect(()=>requireDisposableServerAddress(host,env,()=>({...metadata,Networks:{github_ci_network:{IPAddress:"172.18.0.3"}}}))).toThrow("DOCKER_SERVICE_BINDING_DRIFT");
  expect(()=>requireDisposableServerAddress(host,env,()=>({...metadata,Ports:{"5432/tcp":[{HostIp:"0.0.0.0",HostPort:"15432"}]}}))).toThrow("DOCKER_SERVICE_BINDING_DRIFT");
 });
});
const contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",version:"v01",
 featureDictionarySha256:sha("fixture dictionary"),termsReviewSha256:sha("fixture terms"),derivedWorkReviewSha256:sha("fixture derived"),
 sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2099-12-31T00:00:00.000Z",cohortBucketCount:4,
 features:[{name:"congestion_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:sha("fixture feature"),nonReconstructable:true}],
 labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:sha("fixture label"),nonReconstructable:true}],allowedHorizons:["T-24h","T-6h","T-90m"]};
const input=(horizon:Phase6ReleaseHorizon):Phase7ApprovedDerivedInput=>({horizon,cohortBucket:1,split:"train",featureBuckets:{congestion_bin:1},
 labelBuckets:{delay_bin:2},missingness:{congestion_bin:false,delay_bin:false},qualityFlags:0,censoring:"observed"});
function nativeFixture(){
 const paired=buildPhase7PairedDerivedCandidate(contract,[[input("T-24h"),input("T-6h"),input("T-90m")]],sha("fixture association"));
 const bundle:Phase7DurableDerivedBundle={schema:"v39.phase7.durable-derived-bundle.v1",packet:paired.packet,
  paired:{...paired.association,schema:"v39.phase7.paired-derived-association-reviewed.v1",approvedForUse:true},
  continuous:{schema:"v39.phase7.continuous-gate-out-target-packet.v1",packetId:"3f2504e0-4f89-41d3-9a0c-0305e82c3303",
   derivedPacketSha256:paired.association.packetSha256,targetName:"gate_out_delay_minutes",unit:"minutes",primaryHorizon:"T-6h",
   rows:[{releaseRowId:paired.packet.rows[1].releaseRowId,value:-3.75,censoring:"observed"}]}};
 const approval:Phase7DurableBundleApproval={schema:"v39.phase7.durable-derived-bundle-independent-review.v1",contractSha256:hashPhase7DurableCandidate(contract),
  bundleSha256:hashPhase7DurableCandidate(bundle),sourceParityReviewSha256:sha("fixture parity"),reconstructionReviewSha256:sha("fixture reconstruction"),
  fieldReviewSha256:sha("fixture fields"),associationReviewSha256:paired.association.reviewEvidenceSha256,continuousTargetReviewSha256:sha("fixture target"),
  approvedForDurableStorage:true,sourceMappingPersisted:false,minTargetMinutes:-60,maxTargetMinutes:1440};
 return {bundle,approval,validated:validateDurableDerivedBundle(contract,bundle,approval,new Date())};
}
function conditionalFixture(){
 const native=nativeFixture().bundle,groupId=native.paired.groups[0].groupId;
 const rows=native.packet.rows.map(r=>({...r,labelBuckets:{delay_bin:null},missingness:{...r.missingness,delay_bin:true},
  censoring:"censored" as const,qualityFlags:r.qualityFlags|P7_NO_VERIFIED_LABEL}));
 const packet=createPhase7DerivedReleasePacket(contract,rows,groupId as `${string}-${string}-${string}-${string}-${string}`);
 const packetSha=sha(serializePhase7DerivedReleasePacket(contract,packet));
 const bundle:P7ConditionalScheduleBundle={schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet,
  paired:{...native.paired,packetSha256:packetSha},
  conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256:sha("fixture conditional policy"),derivedPacketSha256:packetSha,
   targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,
   rows:[{releaseRowId:packet.rows.find(r=>r.horizon==="T-6h")!.releaseRowId,value:1,censoring:"observed"}]}};
 return {bundle,validated:validateP7ConditionalScheduleBundle(contract,bundle)};
}
type Constraint={name:string;type:string;validated:boolean;expression:string};
async function constraints(pool:Pool):Promise<Constraint[]>{
 return (await pool.query("SELECT conname name,contype type,convalidated validated,pg_get_constraintdef(oid,true) expression FROM pg_constraint WHERE conrelid=$1::regclass ORDER BY conname",[TABLE])).rows;
}
async function boundary(pool:Pool){
 const queries={
  relations:"SELECT c.relname,c.relkind,pg_get_userbyid(c.relowner) owner,c.relacl::text acl,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='phase7_private' ORDER BY c.relname",
  columns:"SELECT a.attname,a.atttypid::regtype::text type,a.atttypmod,a.attnotnull,a.attidentity,a.attgenerated,a.attacl::text acl,pg_get_expr(d.adbin,d.adrelid) default_expression FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE a.attrelid='phase7_private.derived_release_bundle_v39'::regclass AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum",
  functions:"SELECT p.oid::regprocedure::text signature,pg_get_userbyid(p.proowner) owner,p.proacl::text acl,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='phase7_private' ORDER BY signature",
  triggers:"SELECT tgname,pg_get_triggerdef(oid,true) definition FROM pg_trigger WHERE tgrelid='phase7_private.derived_release_bundle_v39'::regclass ORDER BY tgname",
  roles:"SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls FROM pg_roles WHERE rolname LIKE 'p7_v0116_ci_%' OR rolname='neondb_owner' ORDER BY rolname",
  memberships:"SELECT a.rolname member,b.rolname role,m.admin_option,m.inherit_option,m.set_option FROM pg_auth_members m JOIN pg_roles a ON a.oid=m.member JOIN pg_roles b ON b.oid=m.roleid WHERE a.rolname LIKE 'p7_v0116_ci_%' OR b.rolname LIKE 'p7_v0116_ci_%' OR a.rolname='neondb_owner' OR b.rolname='neondb_owner' ORDER BY member,role",
  namespace:"SELECT pg_get_userbyid(nspowner) owner,nspacl::text acl FROM pg_namespace WHERE nspname='phase7_private'"
 };
 const out:Record<string,unknown>={};for(const [k,q] of Object.entries(queries))out[k]=(await pool.query(q)).rows;return out;
}
async function insert(pool:Pool,packetId:string,bytes:string,rowCount:number,expiry=contract.researchExpiryUtc){
 return pool.query("INSERT INTO "+TABLE+"(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",
  [packetId,sha(bytes),sha("fixture independently reviewed storage"),rowCount,expiry,Buffer.from(bytes)]);
}
async function rejectedTransaction(pool:Pool,text:string,expected:string|{code:string}){
 const client=await pool.connect();
 try{if(typeof expected==="string")await expect(client.query(text)).rejects.toThrow(expected);else await expect(client.query(text)).rejects.toMatchObject(expected);}
 finally{try{await client.query("ROLLBACK");}finally{client.release();}}
}

active("V0116 actual PostgreSQL16 original storage contract",()=>{
 let admin:Pool,owner:Pool,writer:Pool,reader:Pool,expiry:Pool;
 let original:Constraint[],originalBoundary:Record<string,unknown>,installed:Constraint[];
 let nativeId:string,conditionalId:string,standaloneId:string,liveId:string;
 const ownerOpen=async()=>{const c=new Client({connectionString:local(OWNER)});await c.connect();return c;};
 const installerArgs=()=>({open:ownerOpen,sqlBytes:Buffer.from(sql),catalogBytes:readFileSync(CATALOG_PATH)});
 beforeAll(async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||process.env.DATABASE_URL!==ADMIN||process.env.ADB_AUTO_COLLECT!=="0"||process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
   ["AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","P5_V39_PRE_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL"].some(k=>!!process.env[k]))
   throw Error("V0116_FIXTURE_REQUIRES_EXACT_DISPOSABLE_LOCAL_PG16_NO_PROVIDER");
  admin=new Pool({connectionString:ADMIN,max:1});
  const id=(await admin.query("SELECT current_database() db,current_user actor,current_setting('server_version_num')::int version,host(inet_server_addr()) host")).rows[0];
  expect(id.db).toBe("neondb");expect(id.actor).toBe("postgres");expect(id.version).toBeGreaterThanOrEqual(160000);expect(id.version).toBeLessThan(170000);requireDisposableServerAddress(id.host,process.env);
  for(const role of [OWNER,WRITER,READER,EXPIRY])await admin.query("CREATE ROLE "+role+" LOGIN PASSWORD 'ci-only-v0116' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS");
  await admin.query("ALTER DATABASE neondb OWNER TO "+OWNER);
  owner=new Pool({connectionString:local(OWNER),max:1});writer=new Pool({connectionString:local(WRITER),max:1});reader=new Pool({connectionString:local(READER),max:1});expiry=new Pool({connectionString:local(EXPIRY),max:1});
  for(const name of ["p7_derived_release_storage_candidate_NOT_FOR_INSTALL.sql","p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql","p7_research_expiry_candidate_NOT_FOR_INSTALL.sql"])
   await owner.query(readFileSync("data-collection/phase5/review-tools/"+name,"utf8"));
  await owner.query(readFileSync("migrations/staged/V0115__phase5b_conditional_t6_scoped_packet_b_read_v39.sql","utf8"));
  await owner.query("GRANT USAGE ON SCHEMA phase7_private TO "+[WRITER,READER,EXPIRY].join(",")+"; GRANT INSERT ON "+TABLE+" TO "+WRITER+"; GRANT SELECT ON "+TABLE+" TO "+READER+"; GRANT EXECUTE ON FUNCTION phase7_private.research_expiry_status_v39(),phase7_private.sweep_due_research_outputs_v39(integer) TO "+EXPIRY);
  original=await constraints(owner);originalBoundary=await boundary(owner);
 },30000);
 afterAll(async()=>{await Promise.all([expiry,reader,writer,owner,admin].filter(Boolean).map(p=>p.end()));});

 it("requires actual schema owner and does not grant a writer or bootstrap superuser installation authority",async()=>{
  const who=(await owner.query("SELECT current_user actor,session_user login,rolsuper,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=current_user")).rows[0];
  expect(who).toEqual({actor:OWNER,login:OWNER,rolsuper:false,rolcreaterole:false,rolcreatedb:false});
  for(const p of [writer,admin])await rejectedTransaction(p,sql,"V0116_EXACT_EXISTING_PG16_SCHEMA_OWNER_REQUIRED");
  expect(await constraints(owner)).toEqual(original);expect(await boundary(owner)).toEqual(originalBoundary);
 });
 it("forced failure after all shape DDL rolls back every constraint and preserves ACLs, functions and columns",async()=>{
  expect(sql.trimEnd().endsWith("COMMIT;")).toBe(true);
  const failed=sql.replace(/COMMIT;\s*$/,"SELECT 1/0;\nCOMMIT;\n");
  await rejectedTransaction(owner,failed,{code:"22012"});
  const independent=new Pool({connectionString:local(OWNER),max:1});
  try{expect(await constraints(independent)).toEqual(original);expect(await boundary(independent)).toEqual(originalBoundary);expect((await independent.query("SELECT count(*)::int n FROM "+TABLE)).rows[0].n).toBe(0);}
  finally{await independent.end();}
 });
 it("actual exported inspection is a strictly read-only nonsuperuser V0115 catalog read",async()=>{
  const calls:string[]=[];
  const open=async()=>{const c=await ownerOpen(),query=c.query.bind(c);c.query=(async(text:string,args?:unknown[])=>{calls.push(text);return query(text,args);}) as typeof c.query;return c;};
  const out=await inspectV0116({...installerArgs(),open});
  expect(out.status).toBe("V0116_ABSENT_EXACT_NATIVE_SHAPE");expect(out.schemaInstalled).toBe(false);expect(out.schemaDdlCommitted).toBe(false);
  expect(calls[0]).toBe("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");expect(calls.at(-1)).toBe("ROLLBACK");
  expect(calls.every(q=>/^(?:BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(q))).toBe(true);
  expect(await boundary(owner)).toEqual(originalBoundary);expect(await constraints(owner)).toEqual(original);
 });
 it("actual exported installer rolls back DDL after a failed final pin assertion without retrying it",async()=>{
  let pins=0,intents=0;
  await expect(installV0116Once({...installerArgs(),assertPinned:async()=>{if(++pins===2)throw Error("fixture final pin drift");},persistIntent:async()=>{intents++;}})).rejects.toThrow("fixture final pin drift");
  expect(pins).toBe(2);expect(intents).toBe(1);
  expect((await inspectV0116(installerArgs())).status).toBe("V0116_ABSENT_EXACT_NATIVE_SHAPE");
  expect(await boundary(owner)).toEqual(originalBoundary);expect(await constraints(owner)).toEqual(original);
 });
 it("T212 combined actor census refuses missing V0116 without changing the schema",async()=>{
  const expected=JSON.parse(readFileSync(CATALOG_PATH,"utf8")),c=await reader.connect();
  try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   await expect(assertPhase7DerivedStorageActor(c,READER,true,contract.researchExpiryUtc,{name:expected.newConstraintName,expression:expected.newExpression})).rejects.toThrow("exact-installed-shape");
   expect(await assertPhase7DerivedStorageActor(c,READER,true,contract.researchExpiryUtc)).toBeInstanceOf(Date);
  }finally{await c.query("ROLLBACK");c.release();}
  expect(await constraints(owner)).toEqual(original);
 });
 it("commits exact three-check replacement once; independent catalog produces the actual normalized owner contract",async()=>{
  // The real exported owner path loses its ACK only after PostgreSQL COMMIT.
  // It must stop, close that session and leave reconciliation read-only.
  let commits=0,intents=0;
  const open=async()=>{const c=await ownerOpen(),query=c.query.bind(c);c.query=(async(text:string,args?:unknown[])=>{
   const out=await query(text,args);if(text==="COMMIT"){commits++;throw Error("fixture lost migration commit ACK");}return out;
  }) as typeof c.query;return c;};
  await expect(installV0116Once({...installerArgs(),open,persistIntent:async()=>{intents++;}})).rejects.toThrow("HOLD_P5B_V0116_COMMIT_UNKNOWN_READONLY_RECONCILE");
  expect(commits).toBe(1);expect(intents).toBe(1);
  const observed=await inspectV0116(installerArgs());expect(observed.status).toBe("V0116_INSTALLED_EXACT_NO_GO");expect(observed.schemaDdlCommitted).toBe(false);
  const independent=new Pool({connectionString:local(OWNER),max:1});
  try{installed=await constraints(independent);expect(await boundary(independent)).toEqual(originalBoundary);}finally{await independent.end();}
  const gone=original.filter(x=>!installed.some(y=>y.name===x.name)),added=installed.filter(x=>!original.some(y=>y.name===x.name));
  expect(gone).toHaveLength(3);expect(gone.every(x=>x.type==="c"&&x.validated)).toBe(true);
  expect(added).toHaveLength(1);expect(added[0]).toMatchObject({name:"p7_v0116_separate_conditional_bundle_shape",type:"c",validated:true});
  expect(installed.filter(x=>x.name!==added[0].name)).toEqual(original.filter(x=>!gone.some(y=>y.name===x.name)));
  const catalog={schema:"v39.phase5b.v0116.catalog-contract.v1",sqlSha256:sha(sql),oldExpressions:gone.map(x=>x.expression).sort(),newConstraintName:added[0].name,newExpression:added[0].expression};
  if(process.env.P7_V0116_WRITE_CATALOG==="1")writeFileSync(CATALOG_PATH,JSON.stringify(catalog,null,2)+"\n");
  expect(JSON.parse(readFileSync(CATALOG_PATH,"utf8"))).toEqual(catalog);
  console.log("P7_V0116_ACTUAL_PG16_CATALOG_AND_NON_SUPERUSER_COMMIT_READBACK_PASS");
 });
 it("T212 both actual restricted PG16 actors independently verify the exact installed V0116 shape",async()=>{
  const expected=JSON.parse(readFileSync(CATALOG_PATH,"utf8")),scope={name:expected.newConstraintName,expression:expected.newExpression};
  for(const [pool,role,ro] of [[writer,WRITER,false],[reader,READER,true]] as const){
   const c=await pool.connect();try{
    await c.query(ro?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN");
    expect(await assertPhase7DerivedStorageActor(c,role,ro,contract.researchExpiryUtc,scope)).toBeInstanceOf(Date);
    for(const invalid of [{...scope,name:scope.name+"_absent"},{...scope,expression:scope.expression+" "},{...scope,expression:scope.expression.toLowerCase()}])
     await expect(assertPhase7DerivedStorageActor(c,role,ro,contract.researchExpiryUtc,invalid)).rejects.toThrow("exact-installed-shape");
    expect(await assertPhase7DerivedStorageActor(c,role,ro,contract.researchExpiryUtc)).toBeInstanceOf(Date);
   }finally{await c.query("ROLLBACK");c.release();}
  }
  expect(await constraints(owner)).toEqual(installed);expect(await boundary(owner)).toEqual(originalBoundary);
 });
 it("retains the authentic native validator envelope and independent restricted byte readback",async()=>{
  const f=nativeFixture();nativeId=f.validated.packetId;
  expect((await insert(writer,nativeId,f.validated.bytes,f.validated.rowCount)).rowCount).toBe(1);
  const r=(await reader.query("SELECT packet_id::text,bundle_sha256,payload_bytes,row_count,research_expiry_utc FROM "+TABLE+" WHERE packet_id=$1",[nativeId])).rows[0];
  expect(r.packet_id).toBe(nativeId);expect(r.bundle_sha256).toBe(f.validated.bundleSha256);expect(r.payload_bytes.equals(Buffer.from(f.validated.bytes))).toBe(true);
  expect(r.row_count).toBe(3);expect(r.research_expiry_utc.toISOString()).toBe(contract.researchExpiryUtc);
  await expect(insert(writer,nativeId,f.validated.bytes,3)).rejects.toMatchObject({code:"23505"});
 });
 it("accepts actual conditional validator output without certifying or storing a physical gate-out target",async()=>{
  const f=conditionalFixture();conditionalId=f.validated.packetId;
  expect((await insert(writer,conditionalId,f.validated.bytes,f.validated.rowCount)).rowCount).toBe(1);
  const bytes=(await reader.query("SELECT payload_bytes FROM "+TABLE+" WHERE packet_id=$1",[conditionalId])).rows[0].payload_bytes as Buffer;
  expect(bytes.equals(Buffer.from(f.validated.bytes))).toBe(true);const b=JSON.parse(bytes.toString("utf8"));
  expect(b.schema).toBe("v39.phase7.conditional-schedule-derived-bundle.v1");expect(b.continuous).toBeUndefined();
  expect(b.conditional.physicalGateOutCertified).toBe(false);expect(b.conditional.targetName).toBe("provider_schedule_revision_abs_ge_15_min");
  expect(b.packet.rows.every((r:{labelBuckets:Record<string,unknown>;censoring:string})=>Object.values(r.labelBuckets).every(v=>v===null)&&r.censoring==="censored")).toBe(true);
 });
 it("actual SQL rejects malformed, mixed, null, wrong-name and physical-target conditional branches",async()=>{
  const valid=conditionalFixture(),base=valid.bundle;
  const invalid:unknown[]=[
   {...base,continuous:nativeFixture().bundle.continuous}, {...base,schema:"v39.phase7.unreviewed.v1"},
   {...base,conditional:{...base.conditional,physicalGateOutCertified:true}}, {...base,conditional:{...base.conditional,physicalGateOutCertified:null}},
   {...base,conditional:{...base.conditional,targetName:"gate_out_delay_minutes"}}, {...base,conditional:{...base.conditional,targetName:null}},
   {...base,conditional:{...base.conditional,primaryHorizon:"T-24h"}}, {...base,conditional:{...base.conditional,assessment:"LATEST_POST"}},
   {...base,conditional:{...base.conditional,policySha256:"bad"}}, {...base,conditional:{...base.conditional,rows:[]}},
   {...base,conditional:{...base.conditional,rows:[{...base.conditional.rows[0],value:"1"}]}},
   {...base,conditional:{...base.conditional,rows:[{...base.conditional.rows[0],value:2}]}},
   {...base,conditional:{...base.conditional,rows:[{...base.conditional.rows[0],censoring:"censored"}]}},
   {...base,conditional:{...base.conditional,rows:[{...base.conditional.rows[0],releaseRowId:"provider-flight-identifier"}]}},
   {...base,conditional:{...base.conditional,unexpected:true}}, {...base,conditional:null},
   {...base,packet:{...base.packet,rows:[]}}
  ];
  for(const bad of invalid)await expect(insert(writer,valid.validated.packetId,serializePhase7DurableCandidate(bad),3)).rejects.toMatchObject({code:"23514"});
  await expect(insert(writer,valid.validated.packetId,valid.validated.bytes,2)).rejects.toMatchObject({code:"23514"});
  expect((await reader.query("SELECT count(*)::int n FROM "+TABLE)).rows[0].n).toBe(2);
 });
 it("T214 actual V0116 PG16 refuses prospective T6-only candidate without counterfeit T24 or outcome",async()=>{
  const groupId=randomUUID(),approvedProtocol=sha("synthetic separately reviewed future T6 protocol"),
   response=sha("synthetic original T6 source"),native=sha("synthetic independent native T review"),
   expectedProfileSha256=sha("synthetic profile");
  const existing=conditionalFixture().bundle.packet.rows.find(r=>r.horizon==="T-6h")!;
  const originalPacket=createPhase7DerivedReleasePacket(contract,[{
   ...existing,censoring:"not_due",qualityFlags:0,
   labelBuckets:{delay_bin:null},missingness:{...existing.missingness,delay_bin:true}
  }]);
  const fragment={groupId,contractSha256:hashPhase7DurableCandidate(contract),profileSha256:expectedProfileSha256,
   packetSha256:sha(serializePhase7DerivedReleasePacket(contract,originalPacket)),packet:originalPacket};
  const review={horizon:"T-6h" as const,expectedSourceResponseSha256:response,
   independentlyReviewedNativeTEvidenceSha256:native,reviewedStandaloneLaterNoT24:{
    schema:"v39.phase5.standalone-later-asof-no-t24.v1" as const,reviewedProtocolSha256:approvedProtocol,
    reviewedOriginalResponseSha256:response,reviewedNativeTSemanticsSha256:native,
    missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED" as const,
    independentLaterAsOfAndMissingnessReviewAttested:true as const}};
  const draft=prepareP7StandaloneT6ConditionalPreDraft(contract,fragment,{
   review,independentlyApprovedProtocolSha256:approvedProtocol,expectedProfileSha256});
  expect(draft.packet.rows).toHaveLength(1);
  expect(draft).toMatchObject({approvedForDurableStorage:false,settlementAuthorized:false,providerCalls:0,databaseWrites:0});
  expect(draft.conditional.value).toBeNull();expect(draft.packet.packetId).toBe(groupId);
  const before=(await reader.query("SELECT count(*)::int n FROM "+TABLE)).rows[0].n;
  await expect(insert(writer,groupId,serializePhase7DurableCandidate(draft),1)).rejects.toMatchObject({code:"23514"});
  expect((await reader.query("SELECT count(*)::int n FROM "+TABLE)).rows[0].n).toBe(before);
  expect(await constraints(owner)).toEqual(installed);
 });
 it("T215 actual PG16 retained signed T6, original POST, V0122 task/fragment and V0116 settlement without mocked reads",async()=>{
  // Fixture-only retained PRE at an earlier clock: this tests the real
  // subsequent read/issuer/receiver/writer chain, not a retrospective PRE
  // admission or production acquisition. The actual Stage14 writer has its
  // own prospective-clock tests; do not bypass that clock in production.
  const dbNow=(await reader.query("SELECT clock_timestamp() AS now")).rows[0].now,
   f=phase6StandaloneT6PostFixture({},new Date(Date.parse(dbNow)-15000).toISOString(),true),
   o=f.preReview.privatePreReceipt.observation,s=f.sourceScope,
   SOURCE="phase5_fids_source_prod_20261107",LOGIN="phase5_p5_source_login_20261108",SCOPED="phase7_post_scoped_prod20261120",
   scopeFn="phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)";
  const fragment=f.group.fragments[0],row=fragment.packet.rows[0],snapshot=42,taskReceipt=f.group.conditionalTaskProof.postCommitReceiptSha256;
  standaloneId=fragment.groupId;
  let sourceLogin:Pool|undefined,scoped:Pool|undefined;
  let sourceReads=0,groupReads=0;
  const fromLocal=new Date(Date.parse(s.serviceWindowStartUtc)+28800000).toISOString().slice(0,16),
   toLocal=new Date(Date.parse(s.serviceWindowEndUtc)+28800000).toISOString().slice(0,16),
   retrieved=f.audit.row.fids_retrieval_utc,available=f.audit.row.available_at,
   latest=new Date(Math.min(Date.parse(retrieved)+60000,Date.parse(retrieved.slice(0,10)+"T23:59:59.999Z"))).toISOString();
  const packet:P5ReviewedFuturePostOneGet={schema:"v39.phase5.future-post-reviewed-outcome-one-get.v1",manifestSha256:o.manifestSha256,
   requestSha256:sha("synthetic standalone original POST"),githubRunId:"1234567890",reviewedSourceRightsSha256:o.rightsSha256,
   reviewedProviderPriceSha256:sha("price"),reviewedCategoryBudgetSha256:sha("budget"),reviewedRequestContextSha256:sha("context"),
   reviewedProviderContractSha256:s.providerContractSha256,reviewedFrameSha256:s.frameSha256,runDayIndex:o.runDayIndex,slot:s.slot,airportIcao:o.originIcao,
   flightInstanceId:o.serviceKey,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc,plannedSourceFromUtc:s.serviceWindowStartUtc,
   plannedSourceToUtc:s.serviceWindowEndUtc,fromLocal,toLocal,airportIanaTimezone:"Asia/Singapore",postDispatchEarliestUtc:retrieved,
   postDispatchHardLatestUtc:latest,expectedApiUnitsPerGet:2,independentFuturePostRequestAndRightsReview:true};
  const reservation=p5V0083FuturePostReservationSha256(packet),member={number:o.operatorFlightNumber,codeshareStatus:"IsOperator",isCargo:false,airline:{icao:"SIA"},
   departure:{airport:{icao:o.originIcao},scheduledTime:{utc:f.scheduledPost}},arrival:{airport:{icao:o.destinationIcao}},status:"Departed"},
   body=Buffer.from(JSON.stringify({departures:[member],arrivals:[]})),post=addCanonicalFidsEnvelopeHashV39({
    airport:o.originIcao,fromLocal,toLocal,ianaTimezone:"Asia/Singapore",
    fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",airportIcao:o.originIcao,
     fromLocal,toLocal,openapiSha256:s.providerContractSha256,phase5PostReservationSha256:reservation,
     withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false},
    phase5PostReservationSha256:reservation,phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL",
    payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,
    originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
     bodySha256:sha(body),bodyLengthBytes:body.length,bodyBase64:body.toString("base64")},departures:[member],arrivals:[],fetchedAtUtc:retrieved});
  const committedPost={packet,populationQueryId:f.committedPost.populationQueryId,responseSha256:sha(JSON.stringify(post)),normalizedMembers:1,reservationSha256:reservation};
  const cutoff=new Date(Date.parse(o.firstScheduledDepartureUtc)-21600000).toISOString();
  try{
   // Real V0122 function and existing real Phase7 tables; only the source
   // columns needed by the production SELECTs are fixture-created, in this
   // already guarded disposable schema. No helper responses are mocked.
   await owner.query("CREATE SCHEMA clean; CREATE TABLE clean.fids_query_response(population_query_id uuid PRIMARY KEY,response_hash text,raw_payload jsonb,source_airport_icao text,query_direction text,service_window_start_utc timestamptz,service_window_end_utc timestamptz,from_local text,to_local text,airport_iana_timezone text,openapi_sha256 text,fids_retrieval_utc timestamptz,available_at timestamptz,raw_persisted_at_utc timestamptz,raw_expired_at_utc timestamptz); CREATE TABLE clean.flight_population(population_query_id uuid,population_member_id text,canonical_flight_instance_id text,batch_id text,source_airport_icao text,dep_airport_icao text,arr_airport_icao text,flight_number text,dep_scheduled_utc timestamptz,available_at timestamptz,population_role text,source_type text,query_direction text,scope_classification text,codeshare_resolution_status text,response_hash text,provider_content_expired_at_utc timestamptz); CREATE TABLE clean.phase5_fids_allowed_query_v39(query_digest text PRIMARY KEY,manifest_sha256 text,run_day_index integer,airport_icao text,state text,rights_review_sha256 text,horizon text,reviewed_release_sha256 text,provider_contract_sha256 text,slot_id text,service_window_start_utc timestamptz,service_window_end_utc timestamptz); CREATE TABLE clean.phase5_fids_original_binding_v39(population_query_id uuid PRIMARY KEY,query_digest text,manifest_sha256 text,response_hash text,rights_review_sha256 text,source_expires_at_utc timestamptz); CREATE TABLE clean.flight_snapshots(id bigint PRIMARY KEY,flight_instance_id text,horizon text,selected_t_milestone_utc timestamptz,prediction_cutoff_utc timestamptz,created_at timestamptz,population_query_id text,population_member_id text,fids_response_hash text,frame_hash text,config_hash text,selected_t_version text,prediction_state text); CREATE TABLE clean.phase5_cd_pre_task_v39(verified_snapshot_id bigint,manifest_sha256 text,flight_instance_id text,horizon text,state text,selected_native_t_utc timestamptz,prediction_cutoff_utc timestamptz,source_population_query_id text,source_response_sha256 text,reviewed_source_rights_sha256 text,verified_at_utc timestamptz,source_expires_at_utc timestamptz,packet_sha256 text,verified_receipt_sha256 text)");
   await owner.query(readFileSync("migrations/staged/V0122__phase5b_conditional_t6_watermark_scoped_group_v39.sql","utf8"));
   await admin.query("CREATE ROLE "+SOURCE+" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS; CREATE ROLE "+LOGIN+" LOGIN NOINHERIT NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS PASSWORD 'ci-only-v0116'; GRANT "+SOURCE+" TO "+LOGIN+" WITH INHERIT FALSE, SET TRUE; CREATE ROLE "+SCOPED+" LOGIN NOINHERIT NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS PASSWORD 'ci-only-v0116'");
   await owner.query("GRANT USAGE ON SCHEMA clean TO "+SOURCE+"; GRANT SELECT ON clean.fids_query_response,clean.flight_population,clean.flight_snapshots,clean.phase5_fids_original_binding_v39,clean.phase5_fids_allowed_query_v39 TO "+SOURCE+"; GRANT USAGE ON SCHEMA phase7_private TO "+SCOPED+"; GRANT EXECUTE ON FUNCTION "+scopeFn+" TO "+SCOPED);
   sourceLogin=new Pool({connectionString:local(LOGIN),max:1});scoped=new Pool({connectionString:local(SCOPED),max:1});
   const sourcePool={connect:async()=>{sourceReads++;const c=await sourceLogin!.connect();try{await c.query("SET ROLE "+SOURCE);return c;}catch(e){c.release(true);throw e;}}},
    scopedReader={connect:async()=>{groupReads++;return scoped!.connect();}};
   const q=(sql:string,values:unknown[])=>owner.query(sql,values);
   for(const [id,digest,raw,at,fetch] of [[o.sourceQueryId,o.sourceResponseSha256,f.original,o.sourceAvailableUtc,o.sourceAvailableUtc],[committedPost.populationQueryId,committedPost.responseSha256,post,available,retrieved]] as const)
    await q("INSERT INTO clean.fids_query_response VALUES($1,$2,$3::jsonb,$4,'Departure',$5,$6,$7,$8,'Asia/Singapore',$9,$10,$11,$11,NULL)",[id,digest,JSON.stringify(raw),o.originIcao,s.serviceWindowStartUtc,s.serviceWindowEndUtc,fromLocal,toLocal,s.providerContractSha256,fetch,at]);
   for(const [id,digest,batch,scheduled,at] of [[o.sourceQueryId,o.sourceResponseSha256,sha("fixture pre reservation"),o.scheduledDepartureUtc,o.sourceAvailableUtc],[committedPost.populationQueryId,committedPost.responseSha256,reservation,f.scheduledPost,available]] as const)
    await q("INSERT INTO clean.flight_population VALUES($1,'member-1',$2,$3,$4,$4,$5,$6,$7,$8,'requested_airport_primary','fids','Departure','unknown','g5a_conditional_operator_composite_no_native_id',$9,NULL)",[id,o.serviceKey,batch,o.originIcao,o.destinationIcao,o.operatorFlightNumber,scheduled,at,digest]);
   await q("INSERT INTO clean.phase5_fids_allowed_query_v39 VALUES($1,$2,$3,$4,'ACTIVE',$5,'T-6h',$6,$7,$8,$9,$10)",[s.queryDigestSha256,o.manifestSha256,o.runDayIndex,o.originIcao,o.rightsSha256,s.releaseSha256,s.providerContractSha256,s.slot,s.serviceWindowStartUtc,s.serviceWindowEndUtc]);
   await q("INSERT INTO clean.phase5_fids_original_binding_v39 VALUES($1,$2,$3,$4,$5,$6)",[o.sourceQueryId,s.queryDigestSha256,o.manifestSha256,o.sourceResponseSha256,o.rightsSha256,o.sourceExpiresUtc]);
   await q("INSERT INTO clean.flight_snapshots VALUES($1,$2,'T-6h',$3,$4,$5,$6,'member-1',$7,$8,$9,$10,'PRE_DEPARTURE')",[snapshot,o.serviceKey,o.firstScheduledDepartureUtc,cutoff,f.anchor.preIssuedAtUtc,o.sourceQueryId,o.sourceResponseSha256,s.frameSha256,s.configSha256,s.selectedTVersion]);
   await q("INSERT INTO clean.phase5_cd_pre_task_v39 VALUES($1,$2,$3,'T-6h','VERIFIED_ON_TIME',$4,$5,$6,$7,$8,$9,$10,$11,$12)",[snapshot,o.manifestSha256,o.serviceKey,o.firstScheduledDepartureUtc,cutoff,o.sourceQueryId,o.sourceResponseSha256,o.rightsSha256,f.anchor.preIssuedAtUtc,o.sourceExpiresUtc,f.stage14TaskPacketSha256,taskReceipt]);
   await q("INSERT INTO phase7_private.pre_preservation_policy_v39(manifest_sha256,contract_sha256,profile_sha256,rights_sha256,policy_review_sha256,valid_from_utc,valid_until_utc,feature_dictionary_sha256,contract_version,feature_bucket_limits,label_bucket_limits,mapping_hours,research_expiry_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'{\"context_bin\":3}'::jsonb,'{\"delay_bin\":4}'::jsonb,24,$10)",[o.manifestSha256,fragment.contractSha256,fragment.profileSha256,o.rightsSha256,sha("fixture preservation review"),o.sourceAvailableUtc,o.sourceExpiresUtc,f.contract.featureDictionarySha256,f.contract.version,f.contract.researchExpiryUtc]);
   await q("INSERT INTO phase7_private.pre_fragment_v39(row_id,group_id,horizon,cohort_bucket,split,contract_sha256,profile_sha256,research_expiry_utc,packet_sha256,packet_bytes) VALUES($1,$2,'T-6h',$3,$4,$5,$6,$7,$8,$9)",[row.releaseRowId,fragment.groupId,row.cohortBucket,row.split,fragment.contractSha256,fragment.profileSha256,f.contract.researchExpiryUtc,fragment.packetSha256,Buffer.from(serializePhase7DerivedReleasePacket(f.contract,fragment.packet))]);
   await q("INSERT INTO phase7_private.pre_source_link_v39 VALUES($1,$2,$3)",[snapshot,row.releaseRowId,o.sourceExpiresUtc]);
   const input={...f,committedPost,sourcePool,scopedReader,scopedReaderRole:SCOPED};
   await expect(scoped.query("SELECT raw_payload FROM clean.fids_query_response")).rejects.toMatchObject({code:"42501"});
   await expect(scoped.query("SELECT packet_bytes FROM phase7_private.pre_fragment_v39")).rejects.toMatchObject({code:"42501"});
   // The actual group function must bind the reviewed packet and verified task.
   await q("UPDATE clean.phase5_cd_pre_task_v39 SET packet_sha256=$1 WHERE verified_snapshot_id=$2",[sha("different task"),snapshot]);
   await expect(issueP6StandaloneT6PostReceipt(input)).rejects.toThrow("SIGNED_TASK_PACKET_OR_RECEIPT_MISMATCH");
   await q("UPDATE clean.phase5_cd_pre_task_v39 SET packet_sha256=$1 WHERE verified_snapshot_id=$2",[f.stage14TaskPacketSha256,snapshot]);
   // Exercise the same handoff used by the actual protected consumer.
   // A real short delay establishes that the independently signed clock
   // comes AFTER the pre-review database observation, without changing the DB clock.
   const watermarkObservedAtUtc=await readP7RestrictedSourceClock(sourcePool);
   const verified=await receiveP6StandaloneT6PostReview({source:sourcePool,watermarkObservedAtUtc,issue:async()=>{
    await owner.query("SELECT pg_sleep(0.025)");
    const issued=await issueP6StandaloneT6PostReceipt(input),
     envelope=JSON.parse(JSON.stringify(privateP6StandaloneT6ActualPostEnvelope(issued)));
    expect(Date.parse(issued.privateSourceEvidence.observedDbClockUtc)).toBeGreaterThan(Date.parse(watermarkObservedAtUtc));
    await expect(verifyP6StandaloneT6ActualPostEnvelope({...input,envelope,nowUtc:watermarkObservedAtUtc})).rejects.toThrow("POLICY_OR_LIVE_SCOPE");
    return envelope;
   },verify:(envelope,nowUtc)=>verifyP6StandaloneT6ActualPostEnvelope({...input,envelope,nowUtc})});
   console.log("F042_REAL_PG16_POST_REVIEW_TRANSPORT_FRESH_RECEIVER_CLOCK_PASS");
   const before={sourceReads,groupReads};
   expect(before.sourceReads).toBeGreaterThanOrEqual(8);expect(before.groupReads).toBeGreaterThanOrEqual(2);
   expect(verified.privatePair.privatePostReceipt.observation.sourceBodySha256).toBe(sha(body));
   expect(verified.privateTaskProof).toEqual({packetSha256:f.stage14TaskPacketSha256,postCommitReceiptSha256:taskReceipt});
   // F033/F042/F048: inject regressed clock evidence at the adapter only.
   // All SQL and rollback use the actual restricted disposable PG16 actors.
   const settlementInput={trust:f.trust,issued:verified,committedPost,contract:f.contract,profile:f.profile};
   const regressedClock=(pool:Pool,atCall:number)=>{
    let calls=0;
    return {connect:async()=>{
     const c=await pool.connect();
     return new Proxy(c,{get(target,key){
      if(key==="query")return async(sql:string,...args:unknown[])=>{
       const result=await Reflect.apply(target.query,target,[sql,...args]);
       if(sql.startsWith("SELECT clock_timestamp() AS db_clock,")&&++calls===atCall){
        return {...result,rows:result.rows.map((r:Record<string,unknown>)=>({...r,db_clock:new Date(Date.parse(verified.privateGroupObservedAtUtc)-1000)}))};
       }
       return result;
      };
      const value=Reflect.get(target,key);return typeof value==="function"?value.bind(target):value;
     }});
    }};
   };
   const assertAbsent=async()=>expect((await reader.query("SELECT packet_id FROM "+TABLE+" WHERE packet_id=$1",[standaloneId])).rowCount).toBe(0);
   await expect(settleP7StandaloneT6ConditionalSchedule({...settlementInput,bundleWriter:writer,bundleReader:regressedClock(reader,1)})).rejects.toThrow("COMPLETED_CLOCK_REGRESSION");
   await assertAbsent();
   await expect(settleP7StandaloneT6ConditionalSchedule({...settlementInput,bundleWriter:writer,bundleReader:regressedClock(reader,2)})).rejects.toThrow("COMPLETED_CLOCK_REGRESSION");
   await assertAbsent();
   // Actual INSERT followed by regressed pre-COMMIT clock must roll back.
   await expect(settleP7StandaloneT6ConditionalSchedule({...settlementInput,bundleWriter:regressedClock(writer,2),bundleReader:reader})).rejects.toThrow("COMPLETED_CLOCK_REGRESSION");
   await assertAbsent();
   const settled=await settleP7StandaloneT6ConditionalSchedule({trust:f.trust,issued:verified,committedPost,contract:f.contract,profile:f.profile,bundleWriter:writer,bundleReader:reader});
   expect({sourceReads,groupReads}).toEqual(before);
   expect(settled).toMatchObject({status:"STANDALONE_T6_BUNDLE_DURABLE_INDEPENDENT_READBACK",retainedRows:1,databaseWrites:1,insertAttempts:1,
    commitAcknowledged:true,independentlyReadBack:true,conditionalObserved:1,physicalObserved:0,sourceMappingPersisted:false,trainingPublicationAuthorized:false,providerCalls:0});
   const stored=(await reader.query("SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes FROM "+TABLE+" WHERE packet_id=$1",[standaloneId])).rows[0];
   expect(stored.bundle_sha256).toMatch(/^[a-f0-9]{64}$/);expect(stored.approval_sha256).toMatch(/^[a-f0-9]{64}$/);expect(stored.row_count).toBe(1);
   expect(stored.payload_bytes).toBeInstanceOf(Buffer);const bundle=JSON.parse(stored.payload_bytes.toString("utf8"));
   expect(bundle.schema).toBe("v39.phase7.conditional-schedule-derived-bundle.v1");expect(bundle.packet.rows).toHaveLength(1);
   expect(bundle.packet.rows[0].horizon).toBe("T-6h");expect(bundle.conditional.physicalGateOutCertified).toBe(false);
   expect(bundle.conditional.rows[0].value).toBe(1);expect(bundle.conditional.targetName).toBe("provider_schedule_revision_abs_ge_15_min");
   expect(bundle.paired.sourceMappingPersisted).toBe(false);expect(bundle.paired.approvedForUse).toBe(true);
   const duplicate=await settleP7StandaloneT6ConditionalSchedule({trust:f.trust,issued:verified,committedPost,contract:f.contract,profile:f.profile,bundleWriter:writer,bundleReader:reader});
   expect(duplicate.status).toBe("STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY");expect(duplicate.databaseWrites).toBe(0);
   await q("UPDATE clean.fids_query_response SET raw_expired_at_utc=clock_timestamp(),raw_payload=NULL WHERE population_query_id=$1",[o.sourceQueryId]);
   await expect(issueP6StandaloneT6PostReceipt(input)).rejects.toThrow("ACTUAL_T6_UNAVAILABLE");
   console.log("T215_REAL_RESTRICTED_ORIGINAL_TASK_V0122_V0116_SETTLEMENT_NO_MOCK_NO_PROVIDER_NO_PHYSICAL_LABEL");
  }finally{
   // Remove disposable-only additions before the existing catalog/expiry
   // invariance checks. The independently settled durable row remains.
   await Promise.all([sourceLogin?.end(),scoped?.end()]);
   await owner.query("DELETE FROM phase7_private.pre_source_link_v39 WHERE snapshot_id=$1",[snapshot]);
   await owner.query("DELETE FROM phase7_private.pre_fragment_v39 WHERE row_id=$1",[row.releaseRowId]);
   await owner.query("DELETE FROM phase7_private.pre_preservation_policy_v39 WHERE manifest_sha256=$1",[o.manifestSha256]);
   await owner.query("DROP FUNCTION IF EXISTS "+scopeFn+"; REVOKE USAGE ON SCHEMA phase7_private FROM "+SCOPED+"; DROP SCHEMA clean CASCADE");
   await admin.query("DROP ROLE "+LOGIN+"; DROP ROLE "+SOURCE+"; DROP ROLE "+SCOPED);
  }
 },30000);
 it("repeat installation is refused with the exact installed catalog left intact",async()=>{
  await rejectedTransaction(owner,sql,"V0116_ALREADY_INSTALLED_READ_ONLY_RECONCILE");
  const r=await installV0116Once({...installerArgs(),persistIntent:async()=>{throw Error("fixture repeated intent forbidden");}});
  expect(r.status).toBe("V0116_INSTALLED_EXACT_NO_GO");expect(r.alreadyInstalledNoReplay).toBe(true);expect(r.schemaDdlCommitted).toBe(false);
  expect(await constraints(owner)).toEqual(installed);expect(await boundary(owner)).toEqual(originalBoundary);
 });
 it("writer/readback DELETE and overwrite ACLs and existing due-only expiry remain unchanged for both envelopes",async()=>{
  await expect(writer.query("SELECT count(*) FROM "+TABLE)).rejects.toMatchObject({code:"42501"});
  for(const p of [writer,reader]){
   await expect(p.query("DELETE FROM "+TABLE)).rejects.toMatchObject({code:"42501"});
   await expect(p.query("UPDATE "+TABLE+" SET research_expiry_utc=clock_timestamp()+interval '100 years'")).rejects.toMatchObject({code:"42501"});
   await expect(p.query("TRUNCATE "+TABLE)).rejects.toMatchObject({code:"42501"});
   await expect(p.query("SELECT * FROM phase7_private.sweep_due_research_outputs_v39(1)")).rejects.toMatchObject({code:"42501"});
  }
  await expect(reader.query("INSERT INTO "+TABLE+"(packet_id) VALUES('00000000-0000-4000-8000-000000000001')")).rejects.toMatchObject({code:"42501"});
  await expect(expiry.query("DELETE FROM "+TABLE)).rejects.toMatchObject({code:"42501"});
  const live=conditionalFixture();liveId=live.validated.packetId;await insert(writer,liveId,live.validated.bytes,3);
  expect((await expiry.query("SELECT phase7_private.research_expiry_status_v39() s")).rows[0].s.dueBundles).toBe(0);
  expect((await expiry.query("SELECT * FROM phase7_private.sweep_due_research_outputs_v39(1)")).rows[0]).toEqual({bundle_rows:0,fragment_rows:0});
  // Fixture-only clock advance, performed by its existing owner. V0116
  // introduced no permission to update expiry or delete unexpired rows.
  await owner.query("UPDATE "+TABLE+" SET created_at_utc=clock_timestamp()-interval '2 days',research_expiry_utc=clock_timestamp()-interval '1 day' WHERE packet_id=ANY($1::uuid[])",[[nativeId,conditionalId,standaloneId]]);
  expect((await expiry.query("SELECT phase7_private.research_expiry_status_v39() s")).rows[0].s.dueBundles).toBe(3);
  await expect(expiry.query("SELECT * FROM phase7_private.sweep_due_research_outputs_v39(0)")).rejects.toThrow("P7_RESEARCH_SWEEP_LIMIT");
  for(let i=0;i<3;i++)expect((await expiry.query("SELECT * FROM phase7_private.sweep_due_research_outputs_v39(1)")).rows[0]).toEqual({bundle_rows:1,fragment_rows:0});
  expect((await reader.query("SELECT packet_id::text FROM "+TABLE)).rows).toEqual([{packet_id:liveId}]);
  expect((await expiry.query("SELECT phase7_private.research_expiry_status_v39() s")).rows[0].s.dueBundles).toBe(0);
  expect(await boundary(owner)).toEqual(originalBoundary);expect(await constraints(owner)).toEqual(installed);
  console.log("P7_V0116_NATIVE_CONDITIONAL_RESTRICTED_BYTES_AND_UNCHANGED_DUE_EXPIRY_PASS_NO_PROVIDER");
 });
});
