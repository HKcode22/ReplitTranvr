// Safe executable inventory; optional exact read-only role contract check.
// No production mutation, secret echo, provider, scheduler or DDL.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {readFileSync,readSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync,spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {runtimeLaneNames} from "../server/collection/runtime.mjs";
import {protectedLaneRoleAliases,protectedScientificRoleAliases,protectedRoleActorAliases,loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {productionActors,createRestrictedRolePool,inspectRestrictedContracts,parseRestrictedDatabaseUrl} from "../server/collection/roles.mjs";
import {attestExistingActorsDetachedReadOnly,readOnlyGitHubIdentityKeys} from "./uv022-branch-readonly-github-identity.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
const repoBranch=RELEASE_BRANCH;
const digest=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const git=args=>execFileSync("git",args,{encoding:"utf8",
 stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
// Print ONLY named *blocking conditions*, never variable contents, paths,
// DSNs, runtime names, role-plan bytes, endpoint hashes or credentials.
const preflightBlockers=env=>{
 const names=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
  "RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"];
 return Object.freeze([
  ...names.filter(k=>Boolean(env[k])).map(k=>"PRESENT_"+k),
  ...(env.NODE_TLS_REJECT_UNAUTHORIZED==="0"?["TLS_VERIFICATION_DISABLED"]:[]),
  ...(env.ADB_AUTO_COLLECT!=="0"?["PAID_AUTO_COLLECT_NOT_EXPLICITLY_OFF"]:[]),
  ...(env.V39_PHASE6_PROCESS_ARMED!=="0"?["PAID_PROCESS_NOT_EXPLICITLY_DISARMED"]:[])
 ]);
};
const safeGit=()=>{
 try{
  const localBranch=git(["branch","--show-current"]),sha=git(["rev-parse","HEAD"]);
  // A checkout of exact GITHUB_SHA commonly has no local branch. Permit
  // ONLY the existing protected, unarmed, read-only actors census to
  // confirm its GitHub branch identity; not a source/POST approval.
  const branch=attestExistingActorsDetachedReadOnly({
   localBranch,localSha:sha,env:process.env})?repoBranch:localBranch;
  return {branch,sha};
 }catch{return {branch:null,sha:null}}
};
function preflightDiagnostic(env){
 const current=safeGit(),blocked=preflightBlockers(env);
 const path=env.UV022_REVIEWED_ROLE_PLAN_PATH,hashValue=env.UV022_REVIEWED_ROLE_PLAN_SHA256;
 return Object.freeze({status:"UV022_PREFLIGHT_DIAGNOSTIC_NO_GO",
  currentBranchAuthorized:current.branch===repoBranch,
  currentCodeSha40:current.sha&&/^[a-f0-9]{40}$/.test(current.sha)?current.sha:null,
  planPathConfigured:typeof path==="string"&&path.length>0,
  planSha256Configured:digest(hashValue),
  protectedPlanBase64Configured:Boolean(env.UV022_PROTECTED_ROLE_PLAN_BASE64),
  protectedPlanSha256Configured:digest(env.UV022_PROTECTED_ROLE_PLAN_SHA256),
  unsafeEnvironmentConditions:blocked,
  readOnlyPreflightMayInspectConfiguredCredentialNamesWithInheritedSecrets:true,
  liveRoleCatalogVerificationRequiresDisarmedChildProcess:true,
  action:"Run --preflight-configured-plan to inspect the existing reviewed file or protected base64 plan without printing its bytes. If neither is configured, the actual approved plan must be obtained from its existing owner; do not create a substitute approval. Live catalog verification requires a disarmed child environment.",
  planValidated:false,roleCatalogQueried:false,providerCalls:0,databaseWrites:0,
  roleGrantCreated:false,productionCommissioned:false,paidGo:false});
}
function safeAuditError(error){
 // Do not surface database URLs, role contracts, filesystem paths, SQL
 // syntax or raw tool errors from user-controlled configuration.
 if(error instanceof SyntaxError)return "REVIEWED_PLAN_JSON_INVALID";
 if(error?.message==="PLAN_USAGE")return "PLAN_ARGUMENTS_MISSING";
 if(error?.message==="PLAN_CONFIGURATION_MISSING")return "EXISTING_REVIEWED_ROLE_PLAN_NOT_CONFIGURED";
 if(error?.message==="PLAN_CONFIGURATION_CONFLICT")return "REVIEWED_PLAN_CONFIGURATION_CONFLICT";
 if(error?.message==="PLAN_ENCODING")return "REVIEWED_PLAN_ENCODING_INVALID";
 if(error?.message==="ROLE_PLAN_UNARMED_ONLY")return "UNARMED_PROCESS_ENV_REQUIRED";
 if(error?.message==="CATALOG_CHILD_REFUSED")return "READONLY_CATALOG_CHILD_REFUSED";
 if(error?.message==="ROLE_PLAN_CODE_DRIFT")return "REVIEWED_CODE_SHA_MISMATCH";
 if(error?.message==="ROLE_PLAN_BRANCH")return "AUTHORIZED_BRANCH_REQUIRED";
 if(["ENOENT","EISDIR","EACCES","EPERM"].includes(error?.code))return "REVIEWED_PLAN_FILE_UNAVAILABLE";
 if(typeof error?.message==="string"&&error.message.startsWith("UV022_PROTECTED_"))
  return "REVIEWED_PLAN_PIN_OR_CONTRACT_REFUSED";
 return "PLAN_OR_ACTOR_CHECK_REFUSED";
}
// The loader already checks cross-actor alias conflicts. A single existing
// credential may serve multiple aliases of the same actor.
const permittedChildCredential=name=>!/^(?:NODE_|LD_|DYLD_|PG|GIT_|BASH_|PYTHON|SSL_|OPENSSL_|GITHUB_|ADB_|V39_PHASE6_|AERODATABOX_|RAPIDAPI_|UV022_PROTECTED_ROLE_PLAN_|UV022_REVIEWED_ROLE_PLAN_)/.test(name)&&
 !["PATH","HOME","ENV","SHELL","DATABASE_URL"].includes(name);
// This diagnostic never opens a pool. URL parsing checks local shape and the
// reviewed endpoint pin only. Catalog identity and privileges still require
// the separately requested read-only database verification.
function configuredCatalogDiagnostic(env,plan=null,reason=null,scopeName=null){
 const scopeAliases=scopeName===null?null:catalogScopes[scopeName];
 if(scopeName!==null&&!scopeAliases)throw Error("PLAN_USAGE");
 const current=safeGit();
 const action={
  AUTHORIZED_BRANCH_REQUIRED:"Use the production branch without discarding local changes.",
  EXISTING_REVIEWED_ROLE_PLAN_NOT_CONFIGURED:"Obtain the existing independently reviewed exact-code role plan from its authorized owner and configure its approved secret or file reference.",
  REVIEWED_CODE_SHA_MISMATCH:"Have the authorized owner review the current exact code SHA and supply the matching approved plan.",
  REVIEWED_PLAN_FILE_UNAVAILABLE:"Check the configured plan file access with its authorized owner.",
  REVIEWED_PLAN_ENCODING_INVALID:"Check the protected plan encoding with its authorized owner.",
  REVIEWED_PLAN_JSON_INVALID:"Check the reviewed plan bytes with its authorized owner.",
  REVIEWED_PLAN_CONFIGURATION_CONFLICT:"Resolve the conflicting plan references with the authorized owner.",
  PLAN_ARGUMENTS_MISSING:"Check that the configured plan reference and SHA-256 pin are both present.",
  REVIEWED_PLAN_PIN_OR_CONTRACT_REFUSED:"Have the authorized owner check the plan pin and contract.",
 }[reason]??"Check the reviewed plan and scoped role configuration with the authorized owner.";
 // Only inspect the requested existing actor scope. Unrelated optional
 // scientific or POST roles are not a precondition for lawful SOURCE/T6;
 // never print, parse or copy their credentials into this diagnostic.
 const credentials=plan?Object.fromEntries(Object.entries(plan.roles).filter(([alias])=>
  scopeAliases===null||scopeAliases.includes(alias)).map(([alias,r])=>{
  if(!permittedChildCredential(r.databaseUrlEnv))return [alias,"CREDENTIAL_NAME_REFUSED"];
  const raw=env[r.databaseUrlEnv];
  if(!raw)return [alias,"MISSING"];
  try{
   parseRestrictedDatabaseUrl({actor:r.actor,expectedLogin:r.expectedLogin,raw,
    endpointSha256:r.endpointSha256,maxConnections:r.maxConnections??2});
   return [alias,"LOCAL_SHAPE_VALID_CATALOG_UNVERIFIED"];
  }catch{return [alias,"LOCAL_SHAPE_OR_PIN_REFUSED"]}
 })):null;
 const required=(scopeAliases??[...new Set([...Object.values(protectedLaneRoleAliases).flat(),
  ...Object.values(protectedScientificRoleAliases).flat(),...Object.values(preHorizonAliases).flat()])]).slice().sort();
 const missing=plan?required.filter(a=>!Object.hasOwn(plan.roles,a)):null;
 const held=credentials?Object.values(credentials).some(v=>v!=="LOCAL_SHAPE_VALID_CATALOG_UNVERIFIED"):true;
 const ready=!!plan&&!held&&missing.length===0;
 return {status:ready?"CATALOG_LOCAL_CHECKS_PASSED_NOT_COMMISSIONED":"CATALOG_DIAGNOSTIC_NO_GO",
  diagnosticVersion:1,...(scopeName===null?{}:{scope:scopeName}),
  currentBranchAuthorized:current.branch===repoBranch,
  currentCodeSha40:current.sha&&/^[a-f0-9]{40}$/.test(current.sha)?current.sha:null,
  planValidated:!!plan,reason,action:reason?action:ready?
   "The separately requested read-only catalog verification can check actual role identity and privileges.":
   "Ask the authorized owner to resolve missing or refused scoped roles before catalog verification.",
  planPathConfigured:Boolean(env.UV022_REVIEWED_ROLE_PLAN_PATH),
  planFilePinConfigured:digest(env.UV022_REVIEWED_ROLE_PLAN_SHA256),
  protectedPlanConfigured:Boolean(env.UV022_PROTECTED_ROLE_PLAN_BASE64),
  protectedPlanPinConfigured:digest(env.UV022_PROTECTED_ROLE_PLAN_SHA256),
  credentialShapeByAlias:credentials,missingRoleAliases:missing,
  roleCatalogQueried:false,credentialContentsExposed:false,providerCalls:0,databaseWrites:0,
  productionCommissioned:false,paidGo:false};
}
// Derive this from the existing admitted PRE alias binding, not a new
// execution/role registry. T24 has one extra separately commissioned
// witness role; missing it must not become a T6/T90 admission veto.
const preBaseAliases=Object.freeze([...protectedLaneRoleAliases.PRE]);
const preHorizonAliases=Object.freeze({
 "T-24h":Object.freeze([...preBaseAliases,"WITNESS"]),
 "T-6h":preBaseAliases,
 "T-90m":preBaseAliases
});
// Scope names resolve only to the existing runtime's code-owned actor
// bindings. A missing optional role must not prevent an independent lane's
// catalog check. This does not commission a lane or grant any authority.
const catalogScopes=Object.freeze(Object.fromEntries([
 ...Object.entries(protectedLaneRoleAliases).map(([k,v])=>["lane:"+k,v]),
 ...Object.entries(preHorizonAliases).map(([k,v])=>["pre:"+k,v]),
 ...Object.entries(protectedScientificRoleAliases).map(([k,v])=>["science:"+k,v])
]));
async function main(){
 const [mode,path,rolePlanSha]=process.argv.slice(2);
 if(mode==="--diagnose-preflight"){
  if(process.argv.length!==3)throw Error("PLAN_USAGE");
  console.log(JSON.stringify(preflightDiagnostic(process.env)));
  return;
 }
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
   readOnlyCatalogScopes:Object.keys(catalogScopes).sort(),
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
 if(["--verify-plan","--verify-plan-stdin","--verify-plan-stdin-scope","--verify-configured-catalog","--verify-configured-catalog-scope","--preflight-plan","--preflight-configured-plan","--diagnose-configured-catalog","--diagnose-configured-catalog-scope"].includes(mode)){
  const scoped=mode==="--verify-configured-catalog-scope"||mode==="--diagnose-configured-catalog-scope"||mode==="--verify-plan-stdin-scope";
  const configured=mode==="--preflight-configured-plan"||mode==="--verify-configured-catalog"||mode==="--diagnose-configured-catalog"||mode==="--diagnose-configured-catalog-scope"||mode==="--verify-configured-catalog-scope";
  const stdin=mode==="--verify-plan-stdin"||mode==="--verify-plan-stdin-scope";
  const scopeName=scoped?(configured?path:rolePlanSha):null;
  if(scoped&&(!scopeName||!Object.hasOwn(catalogScopes,scopeName)))throw Error("PLAN_USAGE");
  if(scoped?(configured?process.argv.length!==4:process.argv.length!==5):
   configured?process.argv.length!==3:stdin?process.argv.length!==4||!path:process.argv.length!==5||!path||!rolePlanSha)throw Error("PLAN_USAGE");
  // Preflight checks ONLY approved local plan bytes and whether configured
  // credential names are nonempty; it opens no SQL pool and cannot call a
  // provider or mutate a role. A Replit workspace may inherit unrelated DB
  // and provider secrets, so forcing the owner to strip them for this
  // read-only name check is needless operational friction.
  // The separate --verify-plan mode DOES open restricted SQL catalog
  // connections and retains every existing disarm/credential prohibition.
  const env=process.env;
  if((mode==="--verify-plan"||stdin)&&preflightBlockers(env).length)
   throw Error("ROLE_PLAN_UNARMED_ONLY");
  const current=safeGit();
  if(current.branch!==repoBranch)throw Error("ROLE_PLAN_BRANCH");
  const actualCodeSha=current.sha;
  let bytes,pin=rolePlanSha;
  if(configured){
   const localPath=env.UV022_REVIEWED_ROLE_PLAN_PATH,localPin=env.UV022_REVIEWED_ROLE_PLAN_SHA256;
   const wire=env.UV022_PROTECTED_ROLE_PLAN_BASE64,wirePin=env.UV022_PROTECTED_ROLE_PLAN_SHA256;
   const localPresent=Boolean(localPath||localPin),wirePresent=Boolean(wire||wirePin);
   if(!localPresent&&!wirePresent)throw Error("PLAN_CONFIGURATION_MISSING");
   if(localPresent&&(!localPath||!digest(localPin))||wirePresent&&(!wire||!digest(wirePin)))throw Error("PLAN_USAGE");
   if(localPresent&&wirePresent&&localPin!==wirePin)throw Error("PLAN_CONFIGURATION_CONFLICT");
   if(wirePresent){
    if(wire.length>350000||!/^[A-Za-z0-9+/]+={0,2}$/.test(wire))throw Error("PLAN_ENCODING");
    bytes=Buffer.from(wire,"base64");
    if(bytes.toString("base64")!==wire)throw Error("PLAN_ENCODING");
    pin=wirePin;
   }
   if(localPresent){
    const local=readFileSync(localPath);
    if(wirePresent&&!local.equals(bytes))throw Error("PLAN_CONFIGURATION_CONFLICT");
    bytes=local;pin=localPin;
   }
  }else if(stdin){
   pin=path;
   if(!digest(pin))throw Error("PLAN_USAGE");
   const buffer=Buffer.alloc(262145);let length=0;
   while(length<buffer.length){const n=readSync(0,buffer,length,buffer.length-length,null);if(!n)break;length+=n;}
   if(length===buffer.length)throw Error("PLAN_USAGE");
   bytes=buffer.subarray(0,length);
  }else{
   if(!digest(pin))throw Error("PLAN_USAGE");
   bytes=readFileSync(path);
  }
  const plan=loadProtectedRolePlan(bytes,pin);
  if(plan.reviewedCodeSha!==actualCodeSha)throw Error("ROLE_PLAN_CODE_DRIFT");
  if(mode==="--diagnose-configured-catalog"||mode==="--diagnose-configured-catalog-scope"){
   const result=configuredCatalogDiagnostic(env,plan,null,scopeName);
   console.log(JSON.stringify(result));
   if(result.status==="CATALOG_DIAGNOSTIC_NO_GO")process.exitCode=2;
   return;
  }
  if(mode==="--verify-configured-catalog"||mode==="--verify-configured-catalog-scope"){
   // Run the existing read-only catalog verifier in a separate, explicitly
   // disarmed process. Never pass generic DB/provider credentials, Node
   // startup options, or unrelated secrets. No parent environment is changed.
   if(env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("ROLE_PLAN_UNARMED_ONLY");
   const childEnv={PATH:env.PATH??"",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
   // Exact original GitHub event fields alone cross to the disarmed,
   // separately restricted SQL catalog child. The native git SHA is read
   // again in that child; no token, provider secret or paid owner GO.
   let localBranch=null;
   try{localBranch=git(["branch","--show-current"])}catch{}
   if(attestExistingActorsDetachedReadOnly({localBranch,localSha:actualCodeSha,env})){
    for(const name of readOnlyGitHubIdentityKeys)childEnv[name]=env[name];
   }
   const selectedAliases=scoped?catalogScopes[scopeName]:Object.keys(plan.roles);
   for(const name of new Set(selectedAliases.filter(a=>Object.hasOwn(plan.roles,a)).map(a=>plan.roles[a].databaseUrlEnv))){
    if(!permittedChildCredential(name)||Object.hasOwn(childEnv,name))throw Error("ROLE_PLAN_UNARMED_ONLY");
    if(typeof env[name]==="string")childEnv[name]=env[name];
   }
   const childArgs=scoped?["--verify-plan-stdin-scope",pin,scopeName]:["--verify-plan-stdin",pin];
   const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),...childArgs],{
    env:childEnv,input:bytes,encoding:"utf8",timeout:300000,maxBuffer:1048576,stdio:["pipe","pipe","pipe"]
   });
   // Only the existing verifier's structured, redacted result may be printed.
   let result;try{result=JSON.parse(child.stdout)}catch{throw Error("CATALOG_CHILD_REFUSED")}
   if(!(scoped?["SCOPED_ACTOR_CATALOG_READONLY_MATCH_NO_GO","SCOPED_ACTOR_CATALOG_PARTIAL_HOLD_NO_GO"]:["CORE_ACTOR_CATALOG_READONLY_MATCH_NO_GO","ROLE_CATALOG_PARTIAL_HOLD_NO_GO"]).includes(result?.status)||
      result.reviewedCodeSha!==actualCodeSha)throw Error("CATALOG_CHILD_REFUSED");
   console.log(JSON.stringify(result));
   if(child.status!==0)process.exitCode=2;
   return;
  }
  // Before any live restricted-catalog checkout, allow the owner to
  // distinguish missing existing secret *names* from missing role plans.
  // Never print URL contents, source material, passwords or SQL grants.
  // A configured URL is NOT a valid endpoint/role or scientific authority.
  if(mode==="--preflight-plan"||configured){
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
   const horizons=Object.fromEntries(Object.entries(preHorizonAliases).map(
    ([horizon,aliases])=>[horizon,ready(aliases)?"CONFIGURED_UNVERIFIED_NO_GO":"CONFIG_MISSING_NO_GO"]
   ));
   console.log(JSON.stringify({status:"ROLE_PLAN_PREFLIGHT_NOT_COMMISSIONED_NO_GO",
    reviewedCodeSha:actualCodeSha,
    configuredAliases:[...present].sort(),
    missingOrEmptyCredentialAliases:Object.keys(plan.roles).filter(x=>!present.has(x)).sort(),
    missingRoleAliases:[...new Set(Object.values({...protectedLaneRoleAliases,...protectedScientificRoleAliases,...preHorizonAliases}).flat())].filter(x=>!Object.hasOwn(plan.roles,x)).sort(),
    coreLaneConfiguration:core,preHorizonConfiguration:horizons,scientificModeConfiguration:scientific,
    roleCatalogQueried:false,credentialContentsExposed:false,
    productionCommissioned:false,independentScientificAcceptance:false,
    providerCalls:0,databaseWrites:0,roleGrantCreated:false}));
   return;
  }
  // The scoped child uses the same restricted read-only verifier as the
  // full census. Missing aliases are reported without opening their pools.
  // Only selected credentials were passed to this disarmed child.
  if(mode==="--verify-plan-stdin-scope"){
   const aliases=catalogScopes[scopeName],ports=createProtectedRuntimePorts({plan,env,actualCodeSha});
   const verified=[],held=[];
   try{
    for(const alias of [...aliases].sort()){
     let ok=false;
     if(Object.hasOwn(plan.roles,alias)&&permittedChildCredential(plan.roles[alias].databaseUrlEnv))
      try{ok=await ports.commission([alias])===true}catch{/* scoped hold */}
     (ok?verified:held).push(alias);
    }
   }finally{await ports.close()}
   console.log(JSON.stringify({status:held.length?"SCOPED_ACTOR_CATALOG_PARTIAL_HOLD_NO_GO":"SCOPED_ACTOR_CATALOG_READONLY_MATCH_NO_GO",
    scope:scopeName,reviewedCodeSha:actualCodeSha,verifiedAliases:verified,heldAliases:held,
    roleGrantCreated:false,providerCalls:0,databaseWrites:0,productionCommissioned:false,
    signedPolicyAndIndependentAdmissionStillRequired:true}));
   if(held.length)process.exitCode=2;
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
main().catch(e=>{
 const reason=safeAuditError(e);
 if(process.argv[2]==="--diagnose-configured-catalog-scope"&&!Object.hasOwn(catalogScopes,process.argv[3]??"")){
  console.error("UV022_OPERATOR_AUDIT_REFUSED "+reason);
 }else if(["--diagnose-configured-catalog","--diagnose-configured-catalog-scope"].includes(process.argv[2])){
  // A configured-plan failure remains redacted even for an independently
  // requested scoped actor. Do not infer an approved plan from a scope name.
  const scope=process.argv[2]==="--diagnose-configured-catalog-scope"&&Object.hasOwn(catalogScopes,process.argv[3]??"")?process.argv[3]:null;
  console.log(JSON.stringify(configuredCatalogDiagnostic(process.env,null,reason,scope)));
 }else console.error("UV022_OPERATOR_AUDIT_REFUSED "+reason);
 process.exitCode=2;
});
