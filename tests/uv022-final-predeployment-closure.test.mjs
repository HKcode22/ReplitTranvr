// S110: protect the SINGLE final predeployment closure register from silent
// disappearance, duplicate gates, accidental reopening and undocumented "DONE".
// This test is documentation consistency only; it never claims CI/admission GO.
import {readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {test} from "node:test";
import assert from "node:assert/strict";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const file=resolve(root,"CURRENT_GOVERNANCE/UV022_FINAL_PREDEPLOYMENT_CLOSURE.md");
const doc=readFileSync(file,"utf8");
const rows=doc.split(/\r?\n/).filter(line=>/^\|\s*\*\*G\d{2,}\*\*\s*\|/.test(line));
function entries(){
 return rows.map(line=>{
  const c=line.split("|").slice(1,-1).map(s=>s.trim());
  const id=c[0]?.replace(/\*/g,"");
  const status=c[3]??"";
  return {id,stream:c[1],scope:c[2],status,
   outcome:c[4],closed:/^\*\*CLOSED\*\*/.test(status),
   open:/^\*\*OPEN\b/.test(status)};
 });
}
test("one final governing document contains every original exact-scoped gate exactly once",()=>{
 const gates=entries(),ids=gates.map(x=>x.id);
 assert.equal(gates.length>=13,true);
 assert.equal(new Set(ids).size,gates.length);
 for(let i=1;i<=13;i++)assert.ok(ids.includes("G"+String(i).padStart(2,"0")));
 for(const g of gates){
  assert.match(g.stream,/^P0-[1-5](?:\s|$)/);
  assert.match(g.scope,/\b(?:C1_SCOPE|FULL_SCOPE)\b/);
  assert.equal(g.closed||g.open,true,"Invalid state for "+g.id);
  assert.ok(g.outcome.length>=80,"Missing actual acceptance evidence for "+g.id);
 }
});
test("accepted Cron cancellation is immutable, not relabeled an unclosed new crisis",()=>{
 const g=entries().find(x=>x.id==="G02");
 assert.equal(g.closed,true);
 assert.match(doc,/\|\s*CL-001\s*\|\s*G02\s*\|/);
 assert.match(doc,/51261770028/);
 assert.match(doc,/zero pending (?:protected )?deployments/);
});
test("all CLOSED gates must cite an append-only accepted closure row",()=>{
 const accepted=[...doc.matchAll(/^\|\s*CL-\d{3,}\s*\|\s*(G\d{2,})\s*\|/gm)].map(x=>x[1]);
 assert.equal(new Set(accepted).size,accepted.length);
 for(const g of entries())if(g.closed)assert.ok(accepted.includes(g.id),
  g.id+" is marked CLOSED without appended independent receipt");
});
test("no new paid authorization from a five-bucket closure inventory",()=>{
 assert.match(doc,/Stage \*\*A\*\*/);
 assert.match(doc,/\*\*B\*\* = current-code protected role/);
 assert.match(doc,/\*\*C\*\* = provider-original receipt/);
 assert.match(doc,/G11 is an independently scoped/);
 assert.match(doc,/NOT REDEPLOYED/);
 assert.match(doc,/Do not create UV023 while UV022 is still staging/);
 assert.match(doc,/single living authority/);
});
test("existing accepted historical engineering must not be silently reopened",()=>{
 for(const token of ["62 F IDs","24 binary F CLOSED","26 scoped",
    "7 mixed/partial","4 prior ENG_OPEN","F029 decision-closed",
    "2f9b4c9112151266ef86e22fedc7612a898a0e7e",
    "418997269","454313106","417935834","8890475","8890476"])
  assert.ok(doc.includes(token),"Missing pre-existing evidence "+token);
});
