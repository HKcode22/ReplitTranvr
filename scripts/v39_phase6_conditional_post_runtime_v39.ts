/** Fixed-target wrapper. Derive only reviewed public policy bytes in memory
 * from existing protected bases before the original role/child executes. */
import {spawn} from "node:child_process";
import {deriveP6ConditionalRuntimeEnvironment} from "./v39_phase5b_conditional_policy_derivation_v39.mjs";
import {deriveP6ConditionalPostEnvironment} from "../server/lib/disruption/phase6ConditionalSchedulePolicyCompiler_v39";
const targets:Record<string,string>=Object.freeze({reviewer:"scripts/v39_phase7_local_post_review_roles_v39.ts",child:"scripts/v39_phase6_private_post_existing_v0083_child_v39.ts",commission:"scripts/v39_phase5b_conditional_post_commission_v39.ts",publish:"scripts/v39_phase6_conditional_post_producer_v39.ts",recovery:"scripts/v39_phase7_stored_post_recovery_github_v39.ts"});
export function prepareP6ConditionalPostRuntime(original:NodeJS.ProcessEnv,argv:readonly string[]){
 const [mode,...args]=argv;
 if(!Object.hasOwn(targets,mode)||mode==="reviewer"&&(args.join("|")!=="start|reviewer")||mode==="child"&&args.length||mode==="publish"&&args.length||mode==="commission"&&(args.length!==1||!["pre-key","post-key","verify"].includes(args[0]))||mode==="recovery"&&(args.length!==1||!["issue","publish","settle","cleanup"].includes(args[0])))throw Error("HOLD_P6_CONDITIONAL_RUNTIME_WRAPPER_TARGET");
 // An inactive conditional POST commissioning flag must preserve the
 // existing native role behavior and require no additional base inputs.
 const needs=mode==="commission"||mode==="publish"||original.P6_CONDITIONAL_POST_RECEIPTS_APPROVED==="1";
 let env=original,maskValues:readonly string[]=[];
 if(needs){const d=deriveP6ConditionalRuntimeEnvironment(original,targets[mode]);env=mode==="commission"?d.env:deriveP6ConditionalPostEnvironment(d.env,true);maskValues=d.maskValues;}
 return {target:targets[mode],args,env,maskValues};
}
if(process.argv[1]?.endsWith("v39_phase6_conditional_post_runtime_v39.ts"))try{
 const p=prepareP6ConditionalPostRuntime(process.env,process.argv.slice(2));
 for(const value of p.maskValues)process.stdout.write("::add-mask::"+value+"\n");
 const child=spawn(process.execPath,["--import","tsx",p.target,...p.args],{env:p.env,stdio:"inherit",shell:false});
 for(const s of ["SIGTERM","SIGINT"] as const)process.on(s,()=>child.kill(s));
 child.on("error",()=>{console.error("HOLD_P6_CONDITIONAL_RUNTIME_WRAPPER_START");process.exitCode=2});child.on("exit",code=>{process.exitCode=code??2});
}catch{console.error("HOLD_P6_CONDITIONAL_RUNTIME_WRAPPER_REDACTED_NO_REPLAY");process.exitCode=2}
