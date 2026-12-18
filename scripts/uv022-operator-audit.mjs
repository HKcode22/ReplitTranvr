// Safe executable inventory; optional exact read-only role contract check.
// No production mutation, secret echo, provider, scheduler or DDL.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {runtimeLaneNames} from "../server/collection/runtime.mjs";
import {protectedLaneRoleAliases,protectedScientificRoleAliases,protectedRoleActorAliases,loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {productionActors,createRestrictedRolePool,inspectRestrictedContracts} from "../server/collection/roles.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
// Derive this from the existing admitted PRE alias binding, not a new
// execution/role registry. T24 has one extra separately commissioned
// witness role; missing it must not become a T6/T90 admission veto.
const preBaseAliases=Object.freeze([...protectedLaneRoleAliases.PRE]);
const preHorizonAliases=Object.freeze({
 "T-24h":Object.freeze([...preBaseAliases,"WITNESS"]),
 "T-6h":preBaseAliases,
 "T-90m":preBaseAliases
});
async function main(){
 const [mode,path,rolePlanSha]=process.argv.slice(2);
 if(mode==="--inventory"&&path===undefined){
  // This is the actual binder's immutable role mapping, not a second
  // operator-maintained inventory or grant template. No URLs, role secrets,
  // database connections, scoped policy bytes, or owner admission are read.
  const coreLaneRoleBindings=Object.fromEntries(
   Object.entries(protectedLaneRoleAliases).map(([lane,aliases])=>[
    lane,aliases.map(alias=>({alias,actor:protectedRoleActorAliases[alias],
     existingDatabaseGroup:productionActors[protectedRoleActorAliases[alias]].group}))
   ]));
  const modeDependentLanes=runtimeLaneNames.filter(lane=>!Object.hasOwn(protectedLaneRoleAliases,lane));
  console.log(JSON.stringify({status:"UV022_OFFLINE_RUNTIME_INVENTORY",lanes:runtimeLaneNames,
   actors:Object.keys(productionActors),coreLaneRoleBindings,modeDependentLanes,
   protectedRoleCount:Object.keys(productionActors).length,
   preHorizonActorRequirements:preHorizonAliases,
   scientificModeRoleBindings:Object.fromEntries(Object.entries(protectedScientificRoleAliases).map(
    ([mode,aliases])=>[mode,aliases.map(alias=>({alias,
     actor:protectedRoleActorAliases[alias],existingDatabaseGroup:productionActors[protectedRoleActorAliases[alias]].group}))])),
   physicalGateOutSourceIdentityAndRightsNotEstablished:true,
   signedPolicyAndFieldProofStillRequired:true,roleGrantCreated:false,
   contractCommissioningVerified:false,liveStartupEnabled:false,
   providerCalls:0,databaseWrites:0}));
  return;
 }
 if(mode==="--verify-plan"||mode==="--preflight-plan"){
  if(process.argv.length!==5||!path||!rolePlanSha)throw Error("PLAN_USAGE");
  // This mode probes only the SQL catalog/role/TLS read-only contracts of
  // the ALREADY EXISTING actor map. It is neither a native owner nor a GO.
  const env=process.env;
  if(env.DATABASE_URL||env.V39_DATABASE_RUNTIME_URL||
   env.AERODATABOX_API_KEY||env.RAPIDAPI_KEY||
   env.AERODATABOX_WEBHOOK_SECRET||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
   env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0")
   throw Error("ROLE_PLAN_UNARMED_ONLY");
  const actualCodeSha=execFileSync("git",["rev-parse","HEAD"],{
   encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000
  }).trim();
  const plan=loadProtectedRolePlan(readFileSync(path),rolePlanSha);
  if(plan.reviewedCodeSha!==actualCodeSha)throw Error("ROLE_PLAN_CODE_DRIFT");
  // Before any live restricted-catalog checkout, allow the owner to
  // distinguish missing existing secret *names* from missing role plans.
  // Never print URL contents, source material, passwords or SQL grants.
  // A configured URL is NOT a valid endpoint/role or scientific authority.
  if(mode==="--preflight-plan"){
   const present=new Set(Object.entries(plan.roles).filter(([_,role])=>
    typeof env[role.databaseUrlEnv]==="string"&&env[role.databaseUrlEnv].length>0)
    .map(([alias])=>alias));
   const ready=aliases=>aliases.every(alias=>present.has(alias));
   const core=Object.fromEntries(Object.entries(protectedLaneRoleAliases).map(
    ([lane,aliases])=>[lane,ready(aliases)?"CONFIGURED_UNVERIFIED_NO_GO":"CONFIG_MISSING_NO_GO"]
   ));
   const scientific=Object.fromEntries(Object.entries(protectedScientificRoleAliases).map(
    ([mode,aliases])=>[mode,ready(aliases)?"CONFIGURED_UNVERIFIED_NO_GO":"CONFIG_MISSING_NO_GO"]
   ));
   console.log(JSON.stringify({status:"ROLE_PLAN_PREFLIGHT_NOT_COMMISSIONED_NO_GO",
    reviewedCodeSha:actualCodeSha,
    configuredAliases:[...present].sort(),
    missingOrEmptyCredentialAliases:Object.keys(plan.roles).filter(x=>!present.has(x)).sort(),
    missingRoleAliases:[...new Set(Object.values({...protectedLaneRoleAliases,...protectedScientificRoleAliases}).flat())].filter(x=>!Object.hasOwn(plan.roles,x)).sort(),
    coreLaneConfiguration:core,scientificModeConfiguration:scientific,
    roleCatalogQueried:false,credentialContentsExposed:false,
    productionCommissioned:false,independentScientificAcceptance:false,
    providerCalls:0,databaseWrites:0,roleGrantCreated:false}));
   return;
  }
  const ports=createProtectedRuntimePorts({plan,env,actualCodeSha});
  const verified=new Set(),held=[];
  try{
   // A sequential, bounded read-only catalog probe avoids flooding the
   // existing PostgreSQL backend with parallel role sessions. The restricted
   // pool enforces exact TLS, endpoint and SQL ACL on every checkout.
   for(const alias of Object.keys(plan.roles).sort()){
    let approved=false;
    try{approved=await ports.commission([alias])===true}catch{/* no secret output */}
    if(approved)verified.add(alias);else held.push(alias);
   }
  }finally{await ports.close()}
  const laneRoleReadiness=Object.fromEntries(Object.entries(protectedLaneRoleAliases).map(
   ([lane,aliases])=>[lane,aliases.every(alias=>verified.has(alias))?
    "EXISTING_CATALOG_READONLY_MATCH_NO_GO":"ACTOR_NOT_CONFIGURED_OR_HELD"]
  ));
  const allCore=Object.values(laneRoleReadiness).every(v=>v==="EXISTING_CATALOG_READONLY_MATCH_NO_GO");
  const allConfigured=held.length===0;
  const preHorizonRoleReadiness=Object.fromEntries(Object.entries(preHorizonAliases).map(
   ([h,aliases])=>[h,aliases.every(alias=>verified.has(alias))?
    "EXISTING_CATALOG_READONLY_MATCH_NOT_SCIENCE_GO":"MISSING_OR_HELD_RESTRICTED_ROLE"]
  ));
  // Report each real issuer/publisher/settlement/research role group
  // separately: SOURCE and T6 may be ready while POST or the P7 reader
  // remains held. The answer never claims actual GO or accepts a missing
  // optional scientist as a paid SOURCE admission veto.
  const scientificModeRoleReadiness=Object.fromEntries(
   Object.entries(protectedScientificRoleAliases).map(([mode,aliases])=>[
    mode,aliases.every(alias=>verified.has(alias))?
     "EXISTING_CATALOG_READONLY_MATCH_NO_GO":"ACTOR_NOT_CONFIGURED_OR_HELD"
   ])
  );
  console.log(JSON.stringify({
   status:allCore&&allConfigured?"CORE_ACTOR_CATALOG_READONLY_MATCH_NO_GO":"ROLE_CATALOG_PARTIAL_HOLD_NO_GO",
   reviewedCodeSha:actualCodeSha,configuredAliases:Object.keys(plan.roles).length,
   verifiedAliases:[...verified].sort(),heldAliases:held,
   laneRoleReadiness,preHorizonRoleReadiness,scientificModeRoleReadiness,
   actualPhysicalSourceSemanticsAndRightsNotVerified:true,
   livePaidSourceStopBudgetAdmissionNotVerified:true,
   allCoreRoleCatalogsVerified:allCore&&allConfigured,
   signedPolicyAndFieldProofStillRequired:true,
   optionalReviewerPublisherModesNotProven:true,
   separateOwnerAdmissionRequired:true,productionCommissioned:false,
   releaseReady:false,scientificAcceptance:false,
   roleGrantCreated:false,providerCalls:0,databaseWrites:0
  }));
  if(!allCore||!allConfigured)process.exitCode=2;
  return;
 }
 if(mode!=="--verify-role"||!path||process.argv.length!==4)throw Error("USAGE");
 const bytes=readFileSync(path);
 if(bytes.length<100||bytes.length>65536||hash(bytes)!==process.env.UV022_REVIEWED_ROLE_CONTRACT_SHA256)throw Error("ROLE_CONTRACT_PIN");
 const c=JSON.parse(bytes);
 if(c.schema!=="v39.uv022.readonly-role-contract.v1"||!Object.hasOwn(productionActors,c.actor)||!/^[A-Z][A-Z0-9_]{5,90}$/.test(c.databaseUrlEnv)||!Array.isArray(c.functions)||!Array.isArray(c.tables)||c.functions.length+c.tables.length===0)throw Error("ROLE_CONTRACT_SCOPE");
 const pool=createRestrictedRolePool({actor:c.actor,expectedLogin:c.expectedLogin,raw:process.env[c.databaseUrlEnv],endpointSha256:c.endpointSha256,maxConnections:1});
 try{
  const result=await inspectRestrictedContracts({pool,functions:c.functions,tables:c.tables});
  console.log(JSON.stringify({actor:c.actor,...result}));
  if(result.status!=="RESTRICTED_CONTRACTS_MATCH")process.exitCode=2;
 }finally{await pool.end()}
}
main().catch(()=>{console.error("UV022_OPERATOR_AUDIT_REFUSED");process.exitCode=2});
