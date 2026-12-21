import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";

// One read-only crosswalk of the EXISTING canonical registers. This is NOT a
// second tier ledger, invented per-F regression, owner approval or launch gate.
const folder="CURRENT_GOVERNANCE/TIERS";
const read=path=>readFileSync(join(folder,path),"utf8");
const rows=(value,prefix)=>value.split("\n").map(line=>
 line.match(new RegExp("^\\|\\s*("+prefix+"\\d{3})\\s*\\|"))?.[1]
 ).filter(Boolean);
const contiguous=(actual,prefix,count)=>{
 assert.equal(new Set(actual).size,actual.length,prefix+" duplicate canonical ID");
 for(let i=1;i<=count;i++)
  assert(actual.includes(prefix+String(i).padStart(3,"0")),prefix+" historical ID missing "+i);
};
// The canonical W/H appendix includes ALL F001–F062; the short F guide
// currently documents only F001–F060. Preserve that explicit distinction.
test("UV022 tier F/W/H: all 62 canonical failure rows retain their original WHY and HOW cause references",()=>{
 const guide=read("TIER_F_FAILURES.md"),causal=read("WHY_HOW_CAUSAL_REGISTER.md");
 const cited=rows(causal,"F");
 const explained=rows(guide,"F");
 contiguous(cited,"F",62);
 contiguous(explained,"F",60);
 assert.equal(cited.length,62);
 assert.equal(explained.length,60);
 const lines=causal.split("\n").filter(line=>/^\|\s*F\d{3}\s*\|/.test(line));
 assert.equal(lines.length,62);
 for(const line of lines){
  const cells=line.split("|"),m=cells[1].match(/\bF(\d{3})\b/),n=m?.[1];
  assert(n,"unreadable F index");
  assert(cells[2].includes("W"+n),"F"+n+" missing its canonical WHY");
  assert(cells[3].includes("H"+n),"F"+n+" missing its canonical HOW");
 }
 // Missing F061/F062 in a short dated teaching guide does not erase the
 // canonical, genuinely retained incidents or require a fabricated label.
 assert.deepEqual(cited.filter(id=>!explained.includes(id)),["F061","F062"]);
});
test("UV022 tier I/T/C/S: every already-issued implementation, regression, component and simplification ID remains indexed",()=>{
 const expected=[
  ["I","TIER_I_IMPLEMENTATIONS.md",227],
  ["T","TIER_T_REGRESSIONS.md",224],
  ["C","TIER_C_COMPONENTS.md",10],
  ["S","TIER_S_SIMPLIFICATIONS.md",40]
 ];
 for(const [prefix,file,count] of expected){
  const ids=rows(read(file),prefix);
  contiguous(ids,prefix,count);
  assert(ids.length>=count,prefix+" lost previously indexed entries");
 }
});
test("UV022 source authority: one current tier location and no invented acceptance from matching IDs",()=>{
 const guide=read("README.md"),root=readFileSync("CURRENT_GOVERNANCE/README.md","utf8"),
  agents=readFileSync("AGENTS.md","utf8");
 for(const s of ["RECOVERY_REGISTER.md","WHY_HOW_CAUSAL_REGISTER.md","SIMPLIFICATION_REGISTER.md","CLOSURE_MATRIX.json","REPAIR_RELEASE_REGISTER.md"])
  assert(guide.includes(s),"canonical tier source not linked "+s);
 assert(root.includes("This is the only current governing-document folder"));
 assert(agents.includes("standing operator/tool boundary"));
 // The additive reviewed main overlay intentionally does NOT replace the
 // original main AGENTS.md. Require our new owner instruction only in the
 // authorized clean branch where this AGENTS revision actually resides.
 if(agents.includes("OWNER CLARIFICATION (December 19, 2026)")){
  assert(agents.includes("CHECK EXISTING GITHUB EVIDENCE BEFORE ASKING THE OWNER"));
  assert(agents.includes("Do not assume an approval is current"));
 }
 // Physical/rights/retention admission cannot be proved by a document
 // inventory; independent CI and prospective protected receipts still apply.
 assert(read("TIER_C_COMPONENTS.md").includes("Actual active execution"));
});

test("UV022 canonical tier ledger retains all 263 I and 260 T historical rows, not just shortened teaching guides",()=>{
 const recovery=read("RECOVERY_REGISTER.md");
 const realI=rows(recovery,"I"),realT=rows(recovery,"T"),realC=rows(recovery,"C");
 contiguous(realI,"I",263);
 contiguous(realT,"T",260);
 contiguous(realC,"C",10);
 assert.equal(realI.length,263);
 assert.equal(realT.length,260);
 assert.equal(realC.length,10);
 const explanations=rows(read("TIER_I_IMPLEMENTATIONS.md"),"I");
 const regressions=rows(read("TIER_T_REGRESSIONS.md"),"T");
 assert.deepEqual(realI.filter(x=>!explanations.includes(x)).slice(0,3),["I228","I229","I230"]);
 assert.deepEqual(realT.filter(x=>!regressions.includes(x)).slice(0,3),["T225","T226","T227"]);
 // Later append-only scoped fixes are present in the SAME canonical register,
 // not a competing mutable tier index. Their IDs are not table rows.
 assert(recovery.includes("I420"));
 assert(recovery.includes("T417"));
});
test("UV022 W/H appendix records subsequent distinct causes beyond the 62 original F-linked pairs",()=>{
 const body=read("WHY_HOW_CAUSAL_REGISTER.md");
 for(const label of ["W063","H063","W220","H220"])
  assert(body.includes(label),"missing documented distinct cause "+label);
 // No result of a cause inventory is an executable test or legal approval.
 assert(body.includes("REPRODUCED"));
 assert(body.includes("UNKNOWN"));
});
