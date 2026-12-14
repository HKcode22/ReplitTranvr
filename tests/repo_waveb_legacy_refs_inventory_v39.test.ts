import { execFileSync } from "node:child_process";
import { describe, it, expect } from "vitest";
describe("Wave B original-path consumer inventory (offline)",()=>{
 it("prints literal legacy operational references still requiring manual live-reader review",()=>{
  let output="";
  try{output=execFileSync("git",["grep","-I","-n","-F","-e","SEPmd/","-e","artifacts/","--","scripts","server",".github/workflows"],{encoding:"utf8",timeout:30000,maxBuffer:3*1024*1024})}catch(e:any){if(e.status!==1)throw e}
  const lines=output.trim().split(/\r?\n/).filter(Boolean);
  const byFile=Object.fromEntries([...new Set(lines.map(x=>x.split(":")[0]))].map(f=>[f,lines.filter(y=>y.startsWith(f+":")).length]));
  console.log("REPO_WAVEB_UNRECONCILED_OPERATIONAL_REFERENCES="+JSON.stringify({line_count:lines.length,files:byFile,examples:lines.slice(0,90).map(x=>x.slice(0,245)),review_required:true,paid_provider_calls:0}));
 },45000);
});

// Phase 5B: the explicitly disabled V2 reference copies are retired from
// the executable tree, not from immutable Git history. Inspect the exact
// checked-out executable/config paths for lingering literal consumers.
it("retired V2 copies have no remaining literal executable consumers",()=>{
 const retired=["aerodataboxLimiter_v2","carrierHealth_v2","flightStatus_v2","monitor_v2","testFlightSeeder_v2","db_v2","backfill_v2","diagnostic_v2","apiCallTracker","v2Writer","server/db/migrations/001_create_v2_tables.sql"];
 let hits="";
 try{hits=execFileSync("git",["grep","-I","-l","-F",...retired.flatMap(x=>["-e",x]),"--","server","client","shared","scripts","tests",".github","migrations","package.json","tsconfig.json",".replit",":(exclude)tests/repo_waveb_legacy_refs_inventory_v39.test.ts"],{encoding:"utf8",timeout:30000,maxBuffer:3*1024*1024});}catch(e:any){if(e.status!==1)throw e;}
 expect(hits.trim()).toBe("");
 // The historical root migration remains; only its disabled server copy is retired.
 expect(execFileSync("git",["ls-files","--","server/db/migrations/001_create_v2_tables.sql","server/lib/disruption/apiCallTracker.ts","server/lib/disruption/v2Writer.ts"],{encoding:"utf8"}).trim()).toBe("");
 expect(execFileSync("git",["ls-files","--","migrations/001_create_v2_tables.sql"],{encoding:"utf8"}).trim()).toBe("migrations/001_create_v2_tables.sql");
},45000);
