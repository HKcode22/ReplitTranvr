#!/usr/bin/env node
// I175/T172: exact deployed #989 owner runner transport compatibility.
// No API substitution, claim mutation, synthetic absence or release edit.
// Install this file as private bin/gh, with real-gh a link to the original
// authenticated executable. Only the runner's exact claim inventory GET is
// expanded to real authenticated pagination; every other argv is forwarded.
import {spawnSync} from "node:child_process";
import {lstatSync,realpathSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
const endpoint="repos/HKcode22/ReplitTranvr/actions/variables?per_page=100";
const exact=["api","--method","GET",endpoint,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"];
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function hold(){throw Error("HOLD_P5B_CLAIM_INVENTORY_PAGINATION");}
export function combineClaimInventory(pages){
 // Keep the deployed runner's original <=100 bound; no weakened claim check.
 if(!Array.isArray(pages)||pages.length<1||pages.length>100)hold();
 const total=pages[0]?.total_count;
 if(!Number.isSafeInteger(total)||total<0||total>100)hold();
 const rows=[];
 for(const p of pages){
  if(!p||p.total_count!==total||!Array.isArray(p.variables)||p.variables.length>100||
    (total>0&&p.variables.length===0))hold();
  for(const v of p.variables){
   if(!v||typeof v.name!=="string"||v.name.length===0||typeof v.value!=="string")hold();
   rows.push(v);
  }
 }
 if(rows.length!==total||new Set(rows.map(v=>v.name)).size!==total)hold();
 return {total_count:total,variables:rows};
}
function cli(){
 const self=realpathSync(fileURLToPath(import.meta.url));
 const real=join(dirname(self),"real-gh");
 if(!lstatSync(real).isSymbolicLink()||realpathSync(real)===self)hold();
 const args=process.argv.slice(2);
 if(!equal(args,exact)){
  const p=spawnSync(real,args,{stdio:"inherit",env:process.env});
  if(p.error||p.signal||!Number.isInteger(p.status))hold();
  process.exitCode=p.status;return;
 }
 // Capture raw pages only in memory. No private variables or API errors
 // are written to stderr; the original runner consumes the full JSON.
 const p=spawnSync(real,[...args,"--paginate","--slurp"],{encoding:"utf8",timeout:25000,maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"],env:process.env});
 if(p.status!==0||p.error||p.signal)hold();
 const result=combineClaimInventory(JSON.parse(p.stdout));
 process.stdout.write(JSON.stringify(result)+"\n");
}
if(process.argv[1]&&realpathSync(resolve(process.argv[1]))===realpathSync(fileURLToPath(import.meta.url))){
 try{cli();}catch{console.error("HOLD_P5B_CLAIM_INVENTORY_PAGINATION");process.exitCode=2;}
}
