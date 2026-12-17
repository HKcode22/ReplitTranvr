// Safe executable inventory; optional exact read-only role contract check.
// No production mutation, secret echo, provider, scheduler or DDL.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {runtimeLaneNames} from "../server/collection/runtime.mjs";
import {protectedLaneRoleAliases,protectedRoleActorAliases} from "../server/collection/protected-runtime.mjs";
import {productionActors,createRestrictedRolePool,inspectRestrictedContracts} from "../server/collection/roles.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
async function main(){
 const [mode,path]=process.argv.slice(2);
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
   protectedRoleCount:Object.keys(productionActors).length,roleGrantCreated:false,
   contractCommissioningVerified:false,liveStartupEnabled:false,
   providerCalls:0,databaseWrites:0}));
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
