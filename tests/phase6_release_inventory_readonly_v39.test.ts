import {describe,it,expect} from "vitest";
import {chmodSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {lanes,intended,legacy,summarizeInventory} from "../scripts/v39_phase6_release_inventory_readonly.mjs";
describe("Phase6 release metadata inventory no GO",()=>{
 it("resolves all actual canonical workflow jobs and classifies only known flags and secret names",()=>{
  const a=summarizeInventory({readWorkflow:(x:string)=>readFileSync(".github/workflows/"+x,"utf8"),head:"a".repeat(40),
   secretNames:["P6_PRIVATE_READER_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL"],
   variables:[{name:"P6_PRIVATE_SOURCE_REVIEW_MODE",value:"stored"},{name:"P6_PRIVATE_POST_PARENT_ENABLED",value:"secret-looking-unknown-value"},
    {name:"P5_AUTO_SOURCE_DISPATCH_ENABLED",value:"true"},{name:"UNRELATED_VAR",value:"DO_NOT_PRINT"}]});
  expect(a.lanes).toHaveLength(15);
  expect(a.lanes.find(x=>x.lane==="inert_release_stage")?.missingRepositorySecretReferences).toContain("P6_INERT_STAGE_INPUT_SHA256");
  expect(a.lanes.find(x=>x.lane==="early_draw_readonly")?.missingRepositorySecretReferences).toContain("V39_P5_EARLY_DRAW_DATABASE_URL");
  expect(a.lanes).toHaveLength(lanes.length);
  expect(a.lanes.find(x=>x.lane==="early_draw")?.missingRepositorySecretReferences).toContain("V39_P5_EARLY_DRAW_DATABASE_URL");
  expect(a.lanes.find(x=>x.lane==="pre_recovery")?.missingRepositorySecretReferences).toContain("P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64");
  expect(a.lanes.find(x=>x.lane==="retention_metadata")?.missingRepositorySecretReferences).toContain("P5_RETENTION_READER_DATABASE_URL");
  expect(a.lanes.every(x=>x.repositorySecretReferences>0&&x.conditionalOrInheritedSecretsNotResolved)).toBe(true);
  expect(a.lanes.find(x=>x.lane==="daily")?.missingRepositorySecretReferences).toContain("P6_NONPAID_DAILY_POLICY_BASE64");
  expect(a.lanes.find(x=>x.lane==="daily")?.missingRepositorySecretReferences).not.toContain("P6_PRIVATE_READER_DATABASE_URL");
  expect(a.intendedFutureModeFlags).toContainEqual({name:"P6_PRIVATE_SOURCE_REVIEW_MODE",state:"MATCHES_REFERENCE_VALUE"});
  expect(a.legacyCompetingFlags).toContainEqual({name:"P5_AUTO_SOURCE_DISPATCH_ENABLED",state:"MATCHES_REFERENCE_VALUE"});
  expect(a.intendedFutureModeFlags).toContainEqual({name:"P6_PRIVATE_POST_PARENT_ENABLED",state:"OTHER_VALUE"});
  expect(JSON.stringify(a)).not.toContain("secret-looking-unknown-value");
  expect(JSON.stringify(a)).not.toContain("DO_NOT_PRINT");
  expect(a).toMatchObject({secretValuesRead:false,githubMutations:0,providerCalls:0,phase6PaidGo:false});
 });
 it("separates first calendar and later cost stage secret names without demanding paid or optional controller variables",()=>{
  const a=summarizeInventory({readWorkflow:(x:string)=>readFileSync(".github/workflows/"+x,"utf8"),head:"a".repeat(40),
   secretNames:["P5_V39_B0062_PRELAUNCH_STAGE_DATABASE_URL","P5_V39_V0093_COST_ONLY_BUDGET_DATABASE_URL","V39_PHASE6_PROCESS_ARMED"],variables:[]});
  expect(a.initialInertStageConfiguration.status).toBe("EXACT_CURRENT_STAGE_SECRET_NAME_MAP_NOT_APPROVAL");
  expect(a.initialInertStageConfiguration.modes?.[0]).toMatchObject({mode:"calendar",requiredRepositorySecretNameReferences:7,
   presentRepositorySecretNames:["P5_V39_B0062_PRELAUNCH_STAGE_DATABASE_URL","V39_PHASE6_PROCESS_ARMED"]});
  expect(a.initialInertStageConfiguration.modes?.[1]).toMatchObject({mode:"cost",requiredRepositorySecretNameReferences:9});
  expect(a.initialInertStageConfiguration.modes?.[0].absentRepositorySecretNames).not.toContain("V39_PHASE5_SOURCE_RIGHTS_APPROVED");
   expect(a.initialInertStageConfiguration.modes?.[1].absentRepositorySecretNames).not.toContain("V39_PHASE5_SOURCE_RIGHTS_APPROVED");
  expect(a.initialInertStageConfiguration.modes?.[0].presentRepositorySecretNames).not.toContain("P5_V39_V0093_COST_ONLY_BUDGET_DATABASE_URL");
  expect(JSON.stringify(a.initialInertStageConfiguration)).not.toContain("AERODATABOX_API_KEY");
  expect(a.initialInertStageConfiguration.phase6PaidGo).toBe(false);
  const drift=summarizeInventory({readWorkflow:(x:string)=>readFileSync(".github/workflows/"+x,"utf8").replace("secrets.P6_INERT_CALENDAR_REVIEW_APPROVED","secrets.CI_DIFFERENT_NAME"),
   head:"a".repeat(40),secretNames:[],variables:[]});
  expect(drift.initialInertStageConfiguration.status).toBe("STAGE_NAME_MAP_DRIFT_REVIEW_YAML");
 });
 it("refuses a changed job layout instead of certifying an incomplete inventory",()=>{
  expect(()=>summarizeInventory({readWorkflow:()=>"",head:"a".repeat(40),secretNames:[],variables:[]})).toThrow("HOLD_P6_INVENTORY_JOB_CHANGED");
  expect(Object.keys(intended).some(x=>Object.hasOwn(legacy,x))).toBe(false);
 });
 it("runs the owner adapter through paginated name-only reads and rechecks main before reporting",()=>{
  const root=mkdtempSync(join(tmpdir(),"p6-release-inventory-test-")),bin=join(root,"bin"),log=join(root,"gh-calls.jsonl");
  try{
   mkdirSync(bin);
   const gh=join(bin,"gh");
   writeFileSync(gh,`#!/usr/bin/env node
const fs=require("node:fs");
const args=process.argv.slice(2);
if(args[0]!=="api"||args.includes("--method")||args.includes("-X"))process.exit(41);
fs.appendFileSync(process.env.GH_TEST_CALLS,JSON.stringify(args)+"\\n");
const call=args.join(" ");
if(call.includes("git/ref/heads/main")){
 const reads=fs.readFileSync(process.env.GH_TEST_CALLS,"utf8").split("\\n").filter(x=>x.includes("git/ref/heads/main")).length;
 process.stdout.write((process.env.GH_DRIFT_SECOND_READ==="1"&&reads===2?process.env.GH_DRIFT_HEAD:process.env.GH_TEST_HEAD)+"\\n");
}else if(call.includes("/actions/secrets?per_page=100")){
 for(const row of JSON.parse(process.env.GH_TEST_SECRET_ROWS))process.stdout.write(JSON.stringify(row)+"\\n");
}else if(call.includes("/actions/variables?per_page=100")){
 for(const row of JSON.parse(process.env.GH_TEST_VARIABLE_ROWS))process.stdout.write(JSON.stringify(row)+"\\n");
}else process.exit(42);
`);
   chmodSync(gh,0o755);
   const head=spawnSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).stdout.trim();
   const rows=Array.from({length:100},(_,i)=>({name:"UNRELATED_SECRET_"+i,updated_at:"2026-12-03T00:00:00Z"}));
   rows.push({name:"V39_PHASE6_PROCESS_ARMED",updated_at:"2026-12-03T00:00:00Z",private_value:"NEVER_PRINT_SECRET_METADATA"});
   const run=(drift=false)=>{
    writeFileSync(log,"");
    return spawnSync(process.execPath,["scripts/v39_phase6_release_inventory_readonly.mjs"],{cwd:process.cwd(),encoding:"utf8",timeout:20000,env:{
     ...process.env,PATH:bin+":"+process.env.PATH,GITHUB_ACTIONS:"false",P6_INVENTORY_REVIEWED_MAIN:head,GH_TEST_HEAD:head,
     GH_DRIFT_HEAD:"f".repeat(40),GH_DRIFT_SECOND_READ:drift?"1":"0",GH_TEST_CALLS:log,
     GH_TEST_SECRET_ROWS:JSON.stringify(rows),GH_TEST_VARIABLE_ROWS:JSON.stringify([
      {name:"P6_PRIVATE_SOURCE_REVIEW_MODE",value:"stored"},{name:"UNRELATED_VAR",value:"NEVER_PRINT_VARIABLE_VALUE"}
     ])
    }});
   };
   const success=run();
   expect(success.status).toBe(0);
   expect(success.stdout).toContain("V39_PHASE6_PROCESS_ARMED");
   expect(success.stdout).not.toContain("NEVER_PRINT_SECRET_METADATA");
   expect(success.stdout).not.toContain("NEVER_PRINT_VARIABLE_VALUE");
   const calls=readFileSync(log,"utf8").trim().split(/\r?\n/).map(x=>JSON.parse(x));
   expect(calls).toHaveLength(4);
   expect(calls.filter(args=>args.includes("--paginate"))).toHaveLength(2);
   expect(calls.every(args=>args[0]==="api"&&!args.includes("--method")&&!args.includes("-X"))).toBe(true);

   const changedMain=run(true);
   expect(changedMain.status).toBe(2);
   expect(changedMain.stderr).toContain("HOLD_P6_RELEASE_METADATA_INVENTORY_NO_WRITES");
   expect(changedMain.stdout).toBe("");
   const driftCalls=readFileSync(log,"utf8").trim().split(/\r?\n/).map(x=>JSON.parse(x));
   expect(driftCalls.filter(args=>args.some(x=>x.includes("/git/ref/heads/main")))).toHaveLength(2);
   expect(driftCalls.some(args=>args.some(x=>x.includes("/actions/secrets?")))).toBe(true);
  }finally{rmSync(root,{recursive:true,force:true});}
 });
});
