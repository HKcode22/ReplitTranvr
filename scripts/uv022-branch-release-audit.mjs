// S158 branch-only inventory: no overlay, production connection, signing or provider.
// Structural evidence only. Presence of a module is not proof of live wiring.
import {execFileSync} from "node:child_process";
import {readFileSync,existsSync,statSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {pathToFileURL} from "node:url";
import {auditCycleOneFromRepo} from "./uv022-cycle-plan-audit.mjs";
const need=(v,tag)=>{if(!v)throw Error("UV022_BRANCH_RELEASE_AUDIT_"+tag)};
export function auditBranchWorkflow(text){
 need(typeof text==="string"&&/^name: UV022 branch-only manual execution \(STOP DEFAULT\)$/m.test(text)&&/^  workflow_dispatch:/m.test(text)&&!/^  (schedule|push|pull_request|repository_dispatch|workflow_call):/m.test(text),"WORKFLOW_IDENTITY");
 const body=text.split("\njobs:\n")[1];need(body,"JOBS");
 const matches=[...body.matchAll(/^  ([a-z][a-z0-9-]*):\s*$/gm)];
 const jobs=Object.fromEntries(matches.map((m,i)=>[m[1],body.slice(m.index,matches[i+1]?.index??body.length)]));
 const names=Object.keys(jobs);
 const settlement=jobs["protected-branch-signed-post-settlement"]??"";
 return {jobCount:names.length,names,settlementIndependent:!!settlement&&!/^    needs:/m.test(settlement),directScripts:[...new Set([...text.matchAll(/\bnode (scripts\/[a-zA-Z0-9_.-]+\.mjs)\b/g)].map(x=>x[1]))].sort(),
  t24DedicatedJob:names.some(x=>/t24/.test(x)),
  preAttestationDedicatedJob:names.some(x=>/pre.*attest/.test(x)),
  signedDaySupplyDedicatedJob:names.some(x=>/signed-day.*(publish|supply)|day.*prepare.*publish|early-draw/.test(x)),
  enrichmentDedicatedJobs:names.filter(x=>/weather|adsb|ads-b/.test(x)),
  trainingDedicatedJob:names.some(x=>/train|model-fit/.test(x))};
}
export function inspectBranchRelease({root=process.cwd(),tracked,read,exists}={}){
 const files=tracked??execFileSync("git",["ls-files","-z"],{cwd:root,encoding:"utf8",maxBuffer:4000000}).split("\0").filter(Boolean);
 const get=read??(p=>readFileSync(resolve(root,p),"utf8"));
 const has=exists??(p=>existsSync(resolve(root,p))&&statSync(resolve(root,p)).isFile());
 const wf=auditBranchWorkflow(get(".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"));
 need(wf.directScripts.every(has),"WORKFLOW_SCRIPT_MISSING");
 const code=files.filter(p=>/^(scripts|server|tests)\//.test(p)&&/\.(mjs|js|cjs|sh)$/.test(p));
 // Literal relative module specifiers only; dynamic imports and shell-generated
 // references require separate semantic/fixture review. Report rather than hide.
 const missing=[];
 for(const p of code.filter(p=>/\.(mjs|js|cjs)$/.test(p))){
  const raw=get(p);
  for(const m of raw.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s*)["'](\.\.?\/[^"'\n]+)["']/gm)){
   const target=resolve(root,dirname(p),m[1]);
   const prefix=resolve(root)+"/";
   if(!target.startsWith(prefix)||!has(target.slice(prefix.length)))missing.push({file:p,specifier:m[1]});
  }
 }
 return {status:"BRANCH_STRUCTURE_INVENTORY_NOT_DEPLOYMENT",trackedFiles:files.length,counts:Object.fromEntries(["scripts/","server/","tests/","migrations/","config/phase6b/cycle-01/","config/phase6b/cycle-02/",".github/workflows/"].map(p=>[p,files.filter(x=>x.startsWith(p)).length])),
  executableFiles:code.length,missingLiteralRelativeImports:missing,workflow:wf,
  cycle2NativeDayPlans:files.filter(p=>/^config\/phase6b\/cycle-02\/phase6-source-day-\d\d\.json$/.test(p)).length,
  branchTrainingEntrypoints:files.filter(p=>/^(scripts|server)\//.test(p)&&/train|model-fit/i.test(p)),providerCalls:0,databaseWrites:0,paidGo:false,scientificAcceptance:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{const x=inspectBranchRelease(),c=auditCycleOneFromRepo();console.log(JSON.stringify({...x,cycle1:{days:c.parentDays,templates:c.totalTemplates,splits:c.splits,horizons:c.days.reduce((o,d)=>{for(const [k,v] of Object.entries(d.horizons))o[k]=(o[k]??0)+v;return o},{})}}));}
 catch(e){console.error(/^UV022_BRANCH_RELEASE_AUDIT_/.test(e?.message??"")?e.message:"UV022_BRANCH_RELEASE_AUDIT_UNVERIFIED");process.exitCode=2}
}
