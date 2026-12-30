import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

// Items 83 and 140 were once deleted by an edit to another item, and the header totals drifted.
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),".."),dir=path.join(root,"checkpoints-progress");
const file=path.join(dir,"UV022_GOVERNANCE_REMAINING_WORK.md"),skip=!fs.existsSync(file);
const text=skip?"":fs.readFileSync(file,"utf8");

function items(){
 let section="";const out=[];
 for(const line of text.split("\n")){
  if(/^#{1,2} /.test(line))section=line;
  const m=/^\s*- \[([ x])\] \**(\d+)\./.exec(line);
  if(m)out.push({n:Number(m[2]),done:m[1]==="x",section});
 }
 return out;
}
const openIn=letter=>items().filter(i=>!i.done&&i.section.startsWith("## "+letter+". ")).map(i=>i.n).sort((a,b)=>a-b);

test("every checklist number appears once and none is missing",{skip},()=>{
 const seen=items().map(i=>i.n).sort((a,b)=>a-b);
 assert.ok(seen.length>=157,"an item was removed");
 assert.deepEqual(seen,Array.from({length:seen.length},(_,i)=>i+1));
});

test("the totals in the first lines match the boxes",{skip},()=>{
 const m=/\*\*(\d+) items: (\d+) done, (\d+) open\.\*\* Before launch: (\d+)[^.]*?\. After launch: (\d+)\. Before Cycle 3: (\d+)\. Later: (\d+)\./.exec(text.replace(/\([^)]*\)/g,""));
 assert.ok(m,"totals line not found");
 const all=items(),open=all.filter(i=>!i.done).length;
 assert.deepEqual(m.slice(1).map(Number),[all.length,all.length-open,open,...["A","B","C","D"].map(s=>openIn(s).length)]);
 assert.equal(["A","B","C","D"].reduce((n,s)=>n+openIn(s).length,0),open,"an open item is outside sections A to D");
});

test("the launch table names exactly the open launch items",{skip},()=>{
 const part=text.slice(text.indexOf("\n## A. "),text.indexOf("### Already done")>0?text.indexOf("### Already done"):undefined);
 const rows=[...part.matchAll(/^\| (\d+) \|/gm)].map(m=>Number(m[1])).sort((a,b)=>a-b);
 assert.deepEqual(rows,openIn("A"));
});

test("links between the progress files lead somewhere",{skip},()=>{
 for(const name of fs.readdirSync(dir).filter(n=>/^UV022_(GOVERNANCE_REMAINING|AUDIT|AFTER|OPEN|CYCLE2_)/.test(n)))
  for(const [,to] of fs.readFileSync(path.join(dir,name),"utf8").matchAll(/\]\((?!https?:|#)([^)#\s]+)/g))
   assert.ok(fs.existsSync(path.join(dir,to)),name+" -> "+to);
});

test("no 24-hour record is expected while that path is paused",{skip},()=>{
 assert.doesNotMatch(fs.readFileSync(path.join(dir,"UV022_AFTER_DEPLOYMENT_CHECKS.md"),"utf8"),/and a first 24-hour record/);
});
