import {describe,it,expect,vi} from "vitest";
const watchdogMocks=vi.hoisted(()=>({makePool:vi.fn()}));
vi.mock("pg",async original=>({
 ...(await original<typeof import("pg")>()),
 Pool:vi.fn(function(){return watchdogMocks.makePool()})
}));
vi.mock("../server/lib/disruption/phase5CdGithubCodeLineage_v39",async original=>({
 ...(await original<typeof import("../server/lib/disruption/phase5CdGithubCodeLineage_v39")>()),
 verifyP5CdGithubFrozenCodeLineage:vi.fn()
}));
import {createHash,generateKeyPairSync} from "node:crypto";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {requireP5CdGithubPreRelease} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";
import {
 requireP5CdLeaseWatchdogRelease,runP5CdGithubLeaseWatchdog
} from "../server/lib/disruption/phase5CdGithubLeaseWatchdog_v39";
const hash="a".repeat(64),code="b".repeat(40);
function released():NodeJS.ProcessEnv{
 return{
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"schedule",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,
  P5_CD_GH_PRE_APPROVED_CODE_SHA:code,
  P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+code,
  P5_CD_GH_WATCHDOG_ENABLED:"1",P5_CD_GH_WATCHDOG_EXECUTE:"1",
  P5_CD_GH_WATCHDOG_CONFIRM:
   "REAP_EXISTING_CD_LEASES_ONLY_NO_REPLAY_NO_PROVIDER",
  P5_CD_GH_PRE_CONFIRM:"ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER",
  P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_STOP:"0",
  P5_CD_GH_PRE_MODE:"PHASE5_CANARY",
  P5_CD_GH_PHASE5_CANARY_APPROVED:"1",
  V39_PHASE5_FREEZE_SIGNED:"0",V39_PHASE6_PROCESS_ARMED:"0",
  V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",ADB_AUTO_COLLECT:"0",
  P5_CD_GH_PRE_ROSTER_SHA256:hash,V39_P5_MANIFEST_SHA256:hash,
  V39_P5_RIGHTS_SHA256:hash,
  P5_V39_PRE_DATABASE_URL:
   "postgresql://phase5_p30_pre_login_20261107:ci-only@reviewed.example.com/neondb?sslmode=verify-full"
 };
}
function current():NodeJS.ProcessEnv{
 const d=generateKeyPairSync("ed25519").publicKey,q=generateKeyPairSync("ed25519").publicKey;
 const fingerprint=(key:typeof d)=>createHash("sha256").update(key.export({format:"der",type:"spki"})).digest("hex");
 const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_ci_reaper",
  reviewedCodeSha:code,manifestSha256:hash,calendarSha256:hash,releaseSha256:hash,rightsSha256:hash,
  dayReviewerFingerprintSha256:fingerprint(d),dayReviewerPublicKeyPem:d.export({format:"pem",type:"spki"}).toString(),
  queryReviewerFingerprintSha256:fingerprint(q),queryReviewerPublicKeyPem:q.export({format:"pem",type:"spki"}).toString()};
 return {...released(),P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_PHASE5_CANARY_APPROVED:"0",
  V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE6_PROCESS_ARMED:"1",P5_CD_GH_PRE_ROSTER_SHA256:"",
  P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64"),V39_P5_RELEASE_SHA256:hash};
}
function granted(){return{
 db:"neondb",role:"phase5_fids_pre_writer_prod_20261107",
 v0092:true,can_reap:true,old_claim:false,direct_update:false
};}
function mockDb(permission=granted(),states:string[]=[]){
 const queries:Array<{sql:string;args?:unknown[]}>=[];let writes=0;
 return{
  queries,get writes(){return writes;},
  db:{query:async(sql:string,args?:unknown[])=>{
   queries.push({sql,args});
   if(sql.startsWith("SELECT current_database()"))
    return{rows:[permission],rowCount:1};
   if(sql.includes("phase5_cd_reap_once_v39")){
    writes++;
    return{rows:states.map((state,i)=>({
     task_id:String(i+1),new_state:state
    })),rowCount:states.length};
   }
   throw Error("UNEXPECTED_OTHER_QUEUE_SQL");
  }}
 };
}
describe("Phase5 independent V0087 queue lease watchdog (NO provider)",()=>{
 it("rejects STOP, unarmed, wrong event and paid keys before database use",async()=>{
  const cases=[
   {P5_CD_GH_PRE_STOP:"1"},
   {P5_CD_GH_WATCHDOG_ENABLED:"0"},
   {P5_CD_GH_WATCHDOG_EXECUTE:"0"},
   {P5_CD_GH_WATCHDOG_CONFIRM:""},
   {GITHUB_EVENT_NAME:"pull_request"},
   {AERODATABOX_API_KEY:"SHOULD_NOT_BE_USED"}
  ];
  for(const delta of cases){
   const m=mockDb();
   await expect(runP5CdGithubLeaseWatchdog({
    ...released(),...delta
   },m.db)).rejects.toThrow("REFUSED_P5_CD_");
   expect(m.queries.length).toBe(0);
  }
 });
 it("allows recovery only under current reviewed study without minting any flight roster authority",async()=>{
  const e=current(),m=mockDb(granted(),["READY","QUARANTINED"]);
  expect(requireP5CdLeaseWatchdogRelease(e).releaseMode).toBe("PHASE6_APPROVED");
  expect(()=>requireP5CdGithubPreRelease(e)).toThrow("NO_REVIEWED_MAIN");
  const r=await runP5CdGithubLeaseWatchdog(e,m.db);
  expect(r).toMatchObject({claims:0,taskEnrollments:0,directSnapshotWrites:0,quarantinedUnknownWrite:1,readyAfterUnstartedLease:1,providerCalls:0,unknownWriteAutomaticallyRetried:false});
  expect(m.queries.length).toBe(2);expect(m.queries[1].args).toEqual([64]);
  for(const delta of [{P5_CD_GH_PRE_ROSTER_SHA256:hash},{P5_CD_GH_PRE_STOP:"1"},
   {V39_PHASE6_PROCESS_ARMED:""},{V39_PHASE6_PROCESS_ARMED:"invalid"},
   {V39_P5_RELEASE_SHA256:"c".repeat(64)},
   {P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:"invalid"},{P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"0"},
   {RAPIDAPI_KEY:"CI_FORBIDDEN"},{P5_CD_GH_PRIVATE_CURRENT_APPROVED:"1"}]){
   const bad=mockDb();await expect(runP5CdGithubLeaseWatchdog({...e,...delta},bad.db)).rejects.toThrow();
   expect(bad.queries.length).toBe(0);
  }
 });

 it("I195/T192 focused old-main backport: disarmed paid state reaps existing leases only, never enables PRE",async()=>{
  const paused={...current(),V39_PHASE6_PROCESS_ARMED:"0"};
  const m=mockDb(granted(),["READY","MISSED","QUARANTINED"]);
  expect(requireP5CdLeaseWatchdogRelease(paused).releaseMode).toBe("PHASE6_APPROVED");
  expect(()=>requireP5CdGithubPreRelease({...paused,P5_CD_GH_PRE_ROSTER_SHA256:hash})).toThrow();
  const r=await runP5CdGithubLeaseWatchdog(paused,m.db);
  expect(r).toMatchObject({claims:0,taskEnrollments:0,directSnapshotWrites:0,
   providerCalls:0,paidProviderCalls:0,unknownWriteAutomaticallyRetried:false,
   readyAfterUnstartedLease:1,missedDeadlineOrExpiredSource:1,quarantinedUnknownWrite:1});
  expect(m.queries).toHaveLength(2);
  for(const delta of [{P5_CD_GH_PRE_STOP:"1"},{P5_CD_GH_WATCHDOG_ENABLED:"0"},
   {V39_PHASE6_PROCESS_ARMED:""},{V39_PHASE6_PROCESS_ARMED:"invalid"},
   {P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"0"},
   {P5_CD_GH_PRE_ROSTER_SHA256:hash},{GITHUB_REF:"refs/heads/not-main"}]){
   const rejected=mockDb();
   await expect(runP5CdGithubLeaseWatchdog({...paused,...delta},rejected.db)).rejects.toThrow();
   expect(rejected.queries).toHaveLength(0);
  }
 });
 it("I195/T192 exact GitHub watchdog shell preflight permits paused existing-lease cleanup only",()=>{
  const yaml=readFileSync(new URL("../.github/workflows/phase5-cd-github-existing-queue-lease-watchdog.yml",import.meta.url),"utf8");
  const start="      - name: Stop before dependencies, provider or Neon session\n        shell: bash\n        run: |\n";
  const i=yaml.indexOf(start),j=yaml.indexOf("\n      - uses: actions/setup-node@v4",i);
  expect(i).toBeGreaterThan(0);expect(j).toBeGreaterThan(i);
  const shell=yaml.slice(i+start.length,j).split("\n").map(s=>s.startsWith("          ")?s.slice(10):s).join("\n");
  const run=(delta:NodeJS.ProcessEnv={})=>spawnSync("bash",["-c",shell],{
   env:{...process.env,...current(),V39_PHASE6_PROCESS_ARMED:"0",...delta,
    GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
    GITHUB_RUN_ATTEMPT:"1",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"",
    ADB_AUTO_COLLECT:"0",AERODATABOX_API_KEY:"",AERODATABOX_WEBHOOK_SECRET:"",
    DATABASE_URL:"",V39_DATABASE_RUNTIME_URL:"",V39_P5_SOURCE_DATABASE_URL:""},
   encoding:"utf8",timeout:5000,maxBuffer:8192});
  const good=run();expect(good.error).toBeUndefined();expect(good.status).toBe(0);
  for(const delta of [
   {V39_PHASE6_PROCESS_ARMED:""},{V39_PHASE6_PROCESS_ARMED:"invalid"},
   {P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"0"},{P5_CD_GH_PRE_STOP:"1"},
   {P5_CD_GH_WATCHDOG_ENABLED:"0"},{P5_CD_GH_PRE_ARMED:"0"},
   {P5_CD_GH_PRE_ROSTER_SHA256:hash},{P5_V39_PRE_DATABASE_URL:""},
   {V39_PHASE5_FREEZE_SIGNED:"0"},{P5_CD_GH_PRE_MODE:"unknown"}
  ]){
   const x=run(delta);
   expect(x.error).toBeUndefined();
   expect(x.status).toBe(2);
   expect(x.stderr).toMatch(/HOLD_/);
  }
 });
 it("current lease cleanup remains authorized during explicit paid disarm, never grants PRE admission",async()=>{
  const e={...current(),V39_PHASE6_PROCESS_ARMED:"0"};
  const m=mockDb(granted(),["MISSED","QUARANTINED"]);
  const r=await runP5CdGithubLeaseWatchdog(e,m.db);
  expect(r).toMatchObject({claims:0,taskEnrollments:0,directSnapshotWrites:0,providerCalls:0,quarantinedUnknownWrite:1,missedDeadlineOrExpiredSource:1});
  expect(m.queries.length).toBe(2);
  expect(()=>requireP5CdGithubPreRelease({...e,P5_CD_GH_PRE_ROSTER_SHA256:hash})).toThrow();
  const stopped=mockDb();
  await expect(runP5CdGithubLeaseWatchdog({...e,P5_CD_GH_PRE_STOP:"1"},stopped.db)).rejects.toThrow();
  expect(stopped.queries.length).toBe(0);
 });
 it("T215 safely reaps existing leases with Phase6 paid arm and daily SOURCE schedule independently off",async()=>{
  for(const schedule of ["0",""]){
   const e={...current(),V39_PHASE6_PROCESS_ARMED:"0",
    P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:schedule,
    P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"",
    P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:"",V39_P5_RELEASE_SHA256:""};
   const db=mockDb(granted(),["READY","MISSED","QUARANTINED"]);
   expect(requireP5CdLeaseWatchdogRelease(e).releaseMode).toBe("PHASE6_APPROVED");
   const v=await runP5CdGithubLeaseWatchdog(e,db.db);
   expect(v).toMatchObject({claims:0,taskEnrollments:0,directSnapshotWrites:0,
    paidProviderCalls:0,providerCalls:0,unknownWriteAutomaticallyRetried:false,
    readyAfterUnstartedLease:1,missedDeadlineOrExpiredSource:1,quarantinedUnknownWrite:1});
   expect(db.queries).toHaveLength(2);
   expect(db.queries[1].args).toEqual([64]);
   expect(()=>requireP5CdGithubPreRelease({...e,P5_CD_GH_PRE_ROSTER_SHA256:hash})).toThrow();
   for(const delta of [
    {V39_PHASE6_PROCESS_ARMED:""}, {V39_PHASE6_PROCESS_ARMED:"invalid"},
    {P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"2"},
    {P5_CD_GH_PRE_STOP:"1"}, {P5_CD_GH_WATCHDOG_ENABLED:"0"},
    {P5_CD_GH_PRE_ROSTER_SHA256:hash}, {GITHUB_REF:"refs/heads/not-main"},
    {P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:"unreviewed"},
    {P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1"},
    {V39_P5_RELEASE_SHA256:hash},
    {P5_CD_GH_PRIVATE_CURRENT_APPROVED:"1"}, {P5_CD_GH_CODE_LINEAGE_VERIFIED:"wrong"}
   ]){
    const rejected=mockDb();
    await expect(runP5CdGithubLeaseWatchdog({...e,...delta},rejected.db)).rejects.toThrow();
    expect(rejected.queries).toHaveLength(0);
   }
  }
 });
 it("T215 existing path-limited offline watchdog CI runs on stacked PRs, while real reaper remains main-only",()=>{
  const src=readFileSync(new URL("../.github/workflows/phase5-cd-github-existing-queue-lease-watchdog.yml",import.meta.url),"utf8");
  const pr=src.split("  pull_request:\n")[1]?.split("\npermissions:\n")[0];
  expect(pr).toBeTruthy();
  expect(pr).not.toMatch(/^ {4}branches:/m);
  for(const path of ["server/lib/disruption/phase5CdGithubLeaseWatchdog_v39.ts",
    "server/lib/disruption/phase5CdGithubPreReleaseGate_v39.ts",
    "tests/phase5_cd_github_lease_watchdog_offline_v39.test.ts"])
   expect(pr).toContain("      - '"+path+"'");
  expect(src).toContain("github.ref == 'refs/heads/main'");
  expect(src).toContain("P5_CD_GH_WATCHDOG_ENABLED == '1'");
  expect(src).toContain("P5_CD_GH_PRE_ROSTER_SHA256: ${{ vars.P5_CD_GH_PRE_MODE == 'PHASE5_CANARY'");
  expect(src).toContain('[[ "$V39_PHASE6_PROCESS_ARMED" == 0 || "$V39_PHASE6_PROCESS_ARMED" == 1 ]]');
  expect(src).toContain("ADB_AUTO_COLLECT: '0'");
  expect(src).not.toMatch(/pull_request_target:/);
 });

 it("T215 actual production Bash preflight accepts only protected existing-lease recovery while paid and daily SOURCE are off",()=>{
  const yaml=readFileSync(new URL("../.github/workflows/phase5-cd-github-existing-queue-lease-watchdog.yml",import.meta.url),"utf8");
  const begin="      - name: Stop before dependencies, provider or Neon session\n        shell: bash\n        run: |\n";
  const ix=yaml.indexOf(begin),end=yaml.indexOf("\n      - uses: actions/setup-node@v4",ix);
  expect(ix).toBeGreaterThan(0);expect(end).toBeGreaterThan(ix);
  const raw=yaml.slice(ix+begin.length,end);
  const preflight=raw.split("\n").map(s=>s.startsWith("          ")?s.slice(10):s).join("\n");
  expect(preflight).toContain("HOLD_P6_LITERAL_GATE_V39_PHASE6_PROCESS_ARMED");
  expect(preflight).not.toContain("npm ci");
  expect(preflight).not.toContain("v39_phase5_cd_github_lease_watchdog_once_v39.ts");
  const execute=(e:NodeJS.ProcessEnv)=>spawnSync("bash",["-c",preflight],{
   env:{...process.env,...e,GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
    GITHUB_RUN_ATTEMPT:"1",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"",
    ADB_AUTO_COLLECT:"0",AERODATABOX_API_KEY:"",AERODATABOX_WEBHOOK_SECRET:"",
    DATABASE_URL:"",V39_DATABASE_RUNTIME_URL:"",V39_P5_SOURCE_DATABASE_URL:""},
   encoding:"utf8",timeout:5000,maxBuffer:8192
  });
  const paused={...current(),V39_PHASE6_PROCESS_ARMED:"0",
   P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"0",P5_CD_GH_PRE_ROSTER_SHA256:"",
   P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"",
   P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:"",V39_P5_RELEASE_SHA256:""};
  for(const e of [paused,{...paused,P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:""},
   {...current(),V39_PHASE6_PROCESS_ARMED:"0"},
   {...released(),P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:""}]){
   const x=execute(e);
   expect(x.error).toBeUndefined();
   expect(x.status).toBe(0);
   expect(x.stderr).not.toMatch(/HOLD_/);
  }
  for(const delta of [
   {V39_PHASE6_PROCESS_ARMED:""}, {V39_PHASE6_PROCESS_ARMED:"invalid"},
   {P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"2"},{P5_CD_GH_PRE_STOP:"1"},
   {P5_CD_GH_PRE_ARMED:"0"},{P5_CD_GH_WATCHDOG_ENABLED:"0"},
   {P5_CD_GH_PRE_ROSTER_SHA256:hash},{P5_V39_PRE_DATABASE_URL:""},
   {P5_CD_GH_PRE_MODE:"not-a-release"}, {V39_PHASE5_FREEZE_SIGNED:"0"},
   {P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1"}
  ]){
   const x=execute({...paused,...delta});
   expect(x.error).toBeUndefined();
   expect(x.status).toBe(2);
   expect(x.stderr).toMatch(/HOLD_/);
  }
 });
 it("requires V0092 and PRE grant, denies old broad claim and direct queue DML",async()=>{
  for(const delta of [
   {v0092:false},{can_reap:false},{old_claim:true},{direct_update:true},
   {role:"phase5_runtime_application_login"},
   {db:"wrongdb"}
  ]){
   const m=mockDb({...granted(),...delta});
   await expect(runP5CdGithubLeaseWatchdog(
    released(),m.db)).rejects.toThrow(
     "V0092_OR_RESTRICTED_QUEUE_REAPER_NOT_COMMISSIONED");
   expect(m.queries.length).toBe(1);
   expect(m.writes).toBe(0);
  }
 });
 it("reuses exactly one bounded existing reaper, no claims or new flight writer",async()=>{
  const m=mockDb(granted(),[]);
  const r=await runP5CdGithubLeaseWatchdog(released(),m.db);
  expect(r.status).toBe("EMPTY_OR_SAFE_RECOVERY");
  expect(r.inspectedAndMoved).toBe(0);
  expect(r.claims).toBe(0);
  expect(r.directSnapshotWrites).toBe(0);
  expect(r.taskEnrollments).toBe(0);
  expect(r.providerCalls).toBe(0);
  expect(m.queries.length).toBe(2);
  expect(m.queries[1]?.sql).toContain("phase5_cd_reap_once_v39");
  expect(m.queries[1]?.args).toEqual([64]);
  expect(m.queries.every(q=>!q.sql.includes("INSERT INTO")&&
    !q.sql.startsWith("SELECT * FROM clean.phase5_cd_claim_signed_roster_v39("))).toBe(true);
 });
 it("counts missed and recovered leases; UNKNOWN is quarantined NOT auto-retried",async()=>{
  const m=mockDb(granted(),["READY","MISSED","QUARANTINED"]);
  const r=await runP5CdGithubLeaseWatchdog(released(),m.db);
  expect(r.status).toBe("UNKNOWN_WRITE_QUARANTINED_NO_AUTORETRY");
  expect(r.inspectedAndMoved).toBe(3);
  expect(r.readyAfterUnstartedLease).toBe(1);
  expect(r.missedDeadlineOrExpiredSource).toBe(1);
  expect(r.quarantinedUnknownWrite).toBe(1);
  expect(r.unknownWriteAutomaticallyRetried).toBe(false);
  expect(r.phase6PaidGo).toBe(false);
  expect(m.writes).toBe(1);
 });
 it("refuses invalid reaper states, never fabricates an ACK",async()=>{
  const m=mockDb(granted(),["VERIFIED_ON_TIME"]);
  await expect(runP5CdGithubLeaseWatchdog(
   released(),m.db)).rejects.toThrow("REAPER_STATE_UNEXPECTED");
  expect(m.writes).toBe(1);
 });
 it("I218/T215 actual watchdog entrypoint reuses one verified restricted session and never retries an uncertain reaper",async()=>{
  // Import the real entrypoint without starting the CLI or touching the DB.
  vi.stubEnv("P5_CD_GH_WATCHDOG_EXECUTE","0");
  try{
   const {runP5CdGithubLeaseWatchdogMain}=await import("../scripts/v39_phase5_cd_github_lease_watchdog_once_v39");
   const group="phase5_fids_pre_writer_prod_20261107";
   const login="phase5_p30_pre_login_20261107";
   const groups=["phase5_fids_prepare_prod_20261107","phase5_fids_source_prod_20261107",group,"phase5_fids_t24_witness_prod_20261107"];
   for(const outcome of ["success","permission_denied","lost_ack"] as const){
    const sqls:string[]=[];
    const destroy=vi.fn();
    const client={
     release:destroy,
     query:vi.fn(async(sql:string)=>{
      sqls.push(sql);
      const rows=(items:unknown[])=>({rows:items,rowCount:items.length});
      if(sql.includes("pg_catalog.pg_roles auth CROSS JOIN"))return rows([{
       db:"neondb",ver:"160000",effective_role:login,session_login:login,
       login_enabled:true,login_superuser:false,login_admin:false,login_bypass_rls:false,
       group_login_enabled:false,group_inherits:false,can_set_role:true,
       direct_memberships:[{target_role:group,admin_option:false,set_option:true,inherit_option:false}],
       reachable_groups:groups.map(rolname=>({rolname,can_set:rolname===group,inherits:false}))
      }]);
      if(sql==="SET ROLE "+group)return rows([]);
      if(sql.includes("AS can_write_pre"))return rows([{
       effective_role:group,session_login:login,can_write_pre:true,can_write_witness:false,
       can_prepare:false,can_write_original:false,can_directly_write_paid_attempt:false
      }]);
      if(sql.includes(" AS can_reap,"))return rows([{...granted(),can_reap:outcome!=="permission_denied"}]);
      if(sql.startsWith("SELECT task_id::text,new_state")){
       if(outcome==="lost_ack")throw Error("synthetic reaper acknowledgement lost");
       return rows([]);
      }
      throw Error("UNEXPECTED_WATCHDOG_SESSION_SQL");
     })
    };
    const pool={connect:vi.fn(async()=>client),end:vi.fn(async()=>{})};
    watchdogMocks.makePool.mockReturnValueOnce(pool);
    const env={...released(),V39_PHASE6_PROCESS_ARMED:"0"};
    const result=runP5CdGithubLeaseWatchdogMain(env);
    if(outcome==="success")await expect(result).resolves.toMatchObject({status:"EMPTY_OR_SAFE_RECOVERY",providerCalls:0,claims:0,unknownWriteAutomaticallyRetried:false});
    else await expect(result).rejects.toThrow(outcome==="permission_denied"?"V0092_OR_RESTRICTED_QUEUE_REAPER_NOT_COMMISSIONED":"synthetic reaper acknowledgement lost");
    expect(pool.connect).toHaveBeenCalledTimes(1);
    expect(sqls.filter(sql=>sql==="SET ROLE "+group)).toHaveLength(1);
    expect(sqls.filter(sql=>sql.includes(" AS can_reap,"))).toHaveLength(1);
    expect(sqls.filter(sql=>sql.startsWith("SELECT task_id::text,new_state"))).toHaveLength(outcome==="permission_denied"?0:1);
    expect(sqls.filter(sql=>sql.includes("AS direct_memberships")&&sql.includes("AS reachable_groups"))).toHaveLength(1);
    expect(sqls).toHaveLength(outcome==="permission_denied"?4:5);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(destroy).toHaveBeenCalledWith(true);
    expect(pool.end).toHaveBeenCalledTimes(1);
   }
  }finally{vi.unstubAllEnvs()}
 });
 it("manual dispatch still needs exact confirmation and separate approval",()=>{
  expect(requireP5CdLeaseWatchdogRelease({
   ...released(),GITHUB_EVENT_NAME:"workflow_dispatch"
  }).releaseMode).toBe("PHASE5_CANARY");
  expect(()=>requireP5CdLeaseWatchdogRelease({
   ...released(),P5_CD_GH_WATCHDOG_CONFIRM:"wrong"
  })).toThrow("NOT_SEPARATELY_ENABLED_OR_CONFIRMED");
 });
});
