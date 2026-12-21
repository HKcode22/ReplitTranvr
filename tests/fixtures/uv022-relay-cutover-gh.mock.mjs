#!/usr/bin/env node
// Offline deterministic fake GH CLI: never network, never privileged GH state.
import {readFileSync,writeFileSync} from "node:fs";
const file=process.env.UV022_RELAY_TEST_STATE;
if(!file)process.exit(91);
const data=JSON.parse(readFileSync(file,"utf8"));
const args=process.argv.slice(2),R="HKcode22/TravnrClockRelay",T="HKcode22/ReplitTranvr";
const TARGET="7c17d960b1188ae5ef48dc0cb3021007d9402016";
const oldHead="e22cd1bca36a93bbb46bc22962a13b982b01ffec";
const newPr="ad1235958a53c1c54018badddafb3e0386c25734";
const receipt=50745393920;
const four=new Set([50700148882,50700148935,50700149004,50700148847]);
const save=()=>writeFileSync(file,JSON.stringify(data));
const error=()=>{process.stderr.write("GH_FIXTURE_REJECTED\n");process.exit(72)};
const print=x=>process.stdout.write(String(x)+"\n");
const flag=x=>args.includes(x)?args[args.indexOf(x)+1]:undefined;
if(args[0]==="pr"){
 if(args[1]!=="merge"||args[2]!=="46"||flag("-R")!==R||
   !args.includes("--merge")||flag("--match-head-commit")!==newPr||
   data.merged||data.relayMain!==oldHead||data.prHead!==newPr)error();
 data.merged=true;data.relayMain=data.mergeSha;
 data.mergeCount=(data.mergeCount||0)+1;save();
 print("MERGED_BY_FIXTURE");process.exit(0);
}
if(args[0]!=="api")error();
const method=flag("--method")||"GET";
const path=args.find(x=>x.startsWith("repos/"));
const query=flag("--jq");
if(!path)error();
if(method==="PATCH"){
 const pin="P6_RELAY_APPROVED_EXECUTABLE_SHA";
 const key=path===`repos/${R}/actions/variables/${pin}`?"repository":
   path===`repos/${R}/environments/travnr-target-forward/variables/${pin}`?"travnr-target-forward":null;
 if(!key||!data.merged||data.relayMain!==data.mergeSha||
    !args.includes("-f")||!args.includes("name="+pin)||
    !args.includes("value="+data.mergeSha))error();
 if(data.failPatchOnce){data.failPatchOnce=false;save();error()}
 data.pins[key]=data.mergeSha;data.patchCount=(data.patchCount||0)+1;
 save();print("{}");process.exit(0);
}
if(method!=="GET")error();
const a=`repos/${R}`,t=`repos/${T}`;
let v;
if(path===t+"/git/ref/heads/main"&&query===".object.sha")v=data.targetMain||TARGET;
else if(path===t+"/actions/runs/"+receipt&&query===".conclusion")v="success";
else if(path===a+"/git/ref/heads/main"&&query===".object.sha")v=data.relayMain||oldHead;
else if(path===a+"/pulls/46"){
 const o={".head.sha":data.prHead||newPr,".base.ref":"main",
  ".base.sha":oldHead,".head.repo.full_name":R,
  ".merged":data.merged?"true":"false",
  ".state":data.merged?"closed":"open",
  ".draft":"false",".mergeable":"true",".merge_commit_sha":data.merged?data.mergeSha:"pre-merge"};
 v=o[query];
}
else if(path.startsWith(a+"/actions/runs/")){
 const id=Number(path.split("/").at(-1));
 if(!four.has(id))error();
 v=query==='[.head_sha,.conclusion,.event,.run_attempt|tostring] | join("|")'?
  (data.badCi?"invalid|failure|pull_request|1":newPr+"|success|pull_request|1"):undefined;
}
else if(path===a+"/actions/variables/TRAVNR_RELAY_MODE"&&query===".value")v="MULTI_LANE";
else if(path===a+"/actions/variables/TRAVNR_RELAY_ROLLING_ENABLED"&&query===".value")v="1";
else if(path===a+"/actions/variables/TRAVNR_RELAY_ROLLING_ROUTE"&&query===".value")v="INDEPENDENT_WAKE";
else if(path===a+"/actions/variables/TRAVNR_APPROVED_TARGET_MAIN_SHA"&&query===".value")v=TARGET;
else if(path===a+"/environments/travnr-target-forward/variables/TRAVNR_TARGET_FORWARD_ENV_READY"&&query===".value")v="1";
else if(path===a+"/actions/variables/TRAVNR_TARGET_FORWARD_ENV_READY"&&query===".value")v="1";
else if(path===a+"/environments?per_page=100"&&query===".environments[].name")v="travnr-target-forward\ntravnr-cron-audit\nProduction unrelated work (ignore)";
else if(path.endsWith("/variables?per_page=30")&&query==='.variables[] | select(.name=="P6_RELAY_APPROVED_EXECUTABLE_SHA") | .value'){
 if(path===a+"/actions/variables?per_page=30")v=data.pins.repository;
 else if(path===a+"/environments/travnr-target-forward/variables?per_page=30")v=data.pins["travnr-target-forward"];
 else if(path===a+"/environments/travnr-cron-audit/variables?per_page=30")v="";
}
else if(path===a+"/actions/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA"&&query===".value")v=data.pins.repository;
else if(path===a+"/environments/travnr-target-forward/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA"&&query===".value")v=data.pins["travnr-target-forward"];
if(v===undefined)error();
if(v!=="")print(v);
