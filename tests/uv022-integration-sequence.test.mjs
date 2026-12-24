import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";

const workflow=new URL("../.github/workflows/uv022-offline.yml",import.meta.url);
// The additive application fixture deliberately excludes the development CI workflow.
test("complete-main staging connects the same paths in the same order as offline CI",{skip:!existsSync(workflow)},()=>{
 const stage=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const ci=readFileSync(workflow,"utf8");
 const stageTail=stage.slice(stage.lastIndexOf('ROOT=$(git rev-parse --show-toplevel)'));
 const ciBlock=ci.split('test "${#added[@]}" -gt 0')[1]?.split('test "$(git -C .uv022-main diff')[0];
 assert.ok(ciBlock,"complete-main CI overlay block must exist");
 const names=s=>[...s.matchAll(/bash [^\n]*? --connect-([a-z0-9-]+) /g)].map(m=>m[1]);
 const expected=names(ciBlock);
 assert.ok(expected.length>=12,"complete-main CI must contain the reviewed connections");
 assert.equal(new Set(expected).size,expected.length,"duplicate CI connection");
 assert.deepEqual(names(stageTail),expected);
});

test("complete-main modified paths have one shared, bounded source for staging and CI",()=>{
 const {execFileSync}=process.getBuiltinModule("node:child_process");
 const script="scripts/uv022-integration-plan.sh";
 const paths=execFileSync("bash",[script,"--expected-modified-paths"],{encoding:"utf8"}).trim().split("\n");
 assert.equal(paths.length,32);
 assert.equal(new Set(paths).size,paths.length);
 assert.ok(paths.every(p=>/^(?:\.github\/workflows|scripts|server\/lib\/disruption|tests)\/[A-Za-z0-9_.-]+$/.test(p)));
 assert.ok(paths.includes("scripts/v39_phase6_private_current_t24_worker_v39.mjs"));
 assert.ok(paths.includes("scripts/v39_phase6_private_source_one_original_child_github_v39.mjs"),"source child must be explicitly reviewed as modified");
 assert.ok(paths.includes("server/lib/disruption/phase7ContinuousGateOutTarget_v39.ts"));
 const source=readFileSync(new URL("../"+script,import.meta.url),"utf8");
 const stage=source.slice(source.lastIndexOf("ROOT=$(git rev-parse --show-toplevel)"));
 assert.match(stage,/--expected-modified-paths/);
 assert.doesNotMatch(stage,/\bmapfile\b[^\n]*<|\$\(realpath\s/);
 if(existsSync(workflow)){
  const ci=readFileSync(workflow,"utf8");
  assert.match(ci,/uv022-integration-plan\.sh --expected-modified-paths/);
 }
});

test("complete-main overlay verifies nested governance pins before connecting runtime",()=>{
 const {execFileSync,spawnSync}=process.getBuiltinModule("node:child_process");
 const {cpSync,mkdtempSync,rmSync,appendFileSync}=process.getBuiltinModule("node:fs");
 const {tmpdir}=process.getBuiltinModule("node:os");
 const {join}=process.getBuiltinModule("node:path");
 const script="scripts/uv022-integration-plan.sh";
 const dir=mkdtempSync(join(tmpdir(),"uv022-governance-"));
 try {
  cpSync("CURRENT_GOVERNANCE",join(dir,"CURRENT_GOVERNANCE"),{recursive:true});
  const count=JSON.parse(readFileSync(join(dir,"CURRENT_GOVERNANCE","MANIFEST.json"),"utf8")).files.length;
  assert.match(execFileSync("bash",[script,"--verify-staged-governance",dir],{encoding:"utf8"}),new RegExp("STAGED_GOVERNANCE_PINNED_PASS "+count+"\\b"));
  const nested=join(dir,"CURRENT_GOVERNANCE","TIERS","RECOVERY_REGISTER.md");
  appendFileSync(nested,"\nfixture drift\n");
  let result=spawnSync("bash",[script,"--verify-staged-governance",dir],{encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/STAGED_GOVERNANCE_BLOB_TIERS\/RECOVERY_REGISTER.md/);
  rmSync(nested);
  result=spawnSync("bash",[script,"--verify-staged-governance",dir],{encoding:"utf8"});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/ENOENT/);
 } finally {rmSync(dir,{recursive:true,force:true});}
 const stage=readFileSync(script,"utf8").split('ROOT=$(git rev-parse --show-toplevel)').at(-1);
 assert.ok(stage.indexOf('--verify-staged-governance')>=0);
 assert.ok(stage.indexOf('--verify-staged-governance')<stage.indexOf('--connect-source'));
 if(existsSync(workflow)){
  const ci=readFileSync(workflow,"utf8");
  assert.ok(ci.indexOf('--verify-staged-governance')>=0);
  assert.ok(ci.indexOf('--verify-staged-governance')<ci.indexOf('--connect-source'));
 }
});

test("C007/C009: local staging refuses an unreviewed recipe before creating a worktree",()=>{
 const {execFileSync,spawnSync}=process.getBuiltinModule("node:child_process");
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync,existsSync}=process.getBuiltinModule("node:fs");
 const {tmpdir}=process.getBuiltinModule("node:os");
 const {join}=process.getBuiltinModule("node:path");
 const dir=mkdtempSync(join(tmpdir(),"uv022-stage-recipe-"));
 const recipe=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const git=(...args)=>execFileSync("git",args,{cwd:dir,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
 try{
  git("init","-q");git("config","user.name","UV022 fixture");git("config","user.email","fixture@example.invalid");
  mkdirSync(join(dir,"scripts"));mkdirSync(join(dir,"server","collection"),{recursive:true});
  const script=join(dir,"scripts","uv022-integration-plan.sh");
  writeFileSync(script,recipe);writeFileSync(join(dir,"package.json"),"{}");
  writeFileSync(join(dir,"server","collection","runtime.mjs"),"export {};\n");
  git("add",".");git("commit","-qm","reviewed recipe");const sha=git("rev-parse","HEAD");
  writeFileSync(script,recipe+"\n# unreviewed local edit\n");
  const dest=join(dir,"staged");
  const result=spawnSync("bash",[script,sha,sha,"--stage",dest],{cwd:dir,encoding:"utf8"});
  assert.equal(result.status,2,result.stderr);
  assert.match(result.stderr,/UV022_STAGE_RECIPE_SHA_MISMATCH/);
  assert.equal(existsSync(dest),false);
  assert.equal(git("rev-parse","HEAD"),sha);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("C007: hosted and local complete-main overlays expose comparable Git tree identity without deployment",{skip:!existsSync(workflow)},()=>{
 const local=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const ci=readFileSync(workflow,"utf8");
 assert.match(local,/STAGED_COMPLETE_MAIN_TREE %s/);
 assert.match(local,/git -C "\$DEST" write-tree/);
 assert.match(ci,/COMPLETE_MAIN_OVERLAY_TREE %s/);
 assert.match(ci,/rev-parse 'HEAD\^\{tree\}'/);
 assert.match(ci,/GITHUB_STEP_SUMMARY/);
 const before=ci.indexOf('git -C .uv022-main -c user.name=');
 const tree=ci.indexOf('COMPLETE_MAIN_OVERLAY_TREE');
 const install=ci.indexOf('Install existing application dependency lock');
 assert.ok(before>=0&&tree>before&&install>tree);
});

test("C007 I400/T397: local staging rejects an unreviewed main SHA before creating a worktree",()=>{
 const {execFileSync,spawnSync}=process.getBuiltinModule("node:child_process");
 const {mkdtempSync,mkdirSync,writeFileSync,rmSync,existsSync}=process.getBuiltinModule("node:fs");
 const {tmpdir}=process.getBuiltinModule("node:os");
 const {join}=process.getBuiltinModule("node:path");
 const dir=mkdtempSync(join(tmpdir(),"uv022-stage-main-pin-"));
 const recipe=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const git=(...args)=>execFileSync("git",args,{cwd:dir,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
 try{
  git("init","-q");git("config","user.name","UV022 fixture");git("config","user.email","fixture@example.invalid");
  mkdirSync(join(dir,"scripts"));mkdirSync(join(dir,"server","collection"),{recursive:true});
  const script=join(dir,"scripts","uv022-integration-plan.sh"),dest=join(dir,"staged");
  writeFileSync(script,recipe);writeFileSync(join(dir,"package.json"),"{}");
  writeFileSync(join(dir,"server","collection","runtime.mjs"),"export {};\n");
  git("add",".");git("commit","-qm","fictional unreviewed main");const sha=git("rev-parse","HEAD");
  const result=spawnSync("bash",[script,sha,sha,"--stage",dest],{cwd:dir,encoding:"utf8"});
  assert.equal(result.status,2,result.stderr);
  assert.match(result.stderr,/UV022_STAGE_UNREVIEWED_MAIN_BASE_NO_GO/);
  assert.equal(existsSync(dest),false);
  assert.equal(git("rev-parse","HEAD"),sha);
  const invalid=spawnSync("bash",[script,sha,sha,"--stage",dest,"--expected-tree","x".repeat(40)],{cwd:dir,encoding:"utf8"});
  assert.equal(invalid.status,2,invalid.stderr);
  assert.match(invalid.stderr,/UV022_STAGE_EXPECTED_TREE_INVALID/);
  assert.equal(existsSync(dest),false);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test("C007 I400/T397: reviewed staging validates the exact independent hosted tree before handoff",()=>{
 const script=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const stage=script.slice(script.lastIndexOf("ROOT=$(git rev-parse --show-toplevel)"));
 assert.match(stage,/UV022_STAGE_UNREVIEWED_MAIN_BASE_NO_GO/);
 assert.match(stage,/7c17d960b1188ae5ef48dc0cb3021007d9402016/);
 assert.match(stage,/STAGED_COMPLETE_MAIN_TREE %s/);
 assert.match(stage,/UV022_STAGE_HOSTED_TREE_MISMATCH_NO_GO/);
 assert.match(stage,/STAGED_COMPLETE_MAIN_HOSTED_TREE_MATCH_NOT_COMMISSIONED/);
 const shaCheck=stage.indexOf("UV022_STAGE_RECIPE_SHA_MISMATCH");
 const mainCheck=stage.indexOf("UV022_STAGE_UNREVIEWED_MAIN_BASE_NO_GO");
 const writeTree=stage.indexOf("STAGED_TREE=$(git");
 const compare=stage.indexOf('if [ "$STAGED_TREE" != "$EXPECTED_TREE" ]');
 assert.ok(shaCheck>=0&&mainCheck>shaCheck&&writeTree>mainCheck&&compare>writeTree);
});

test("I407/T404: hosted complete-main CI executes the real owner stage script against its tree",{skip:!existsSync(workflow)},()=>{
 const ci=readFileSync(workflow,"utf8");
 const mark=ci.indexOf("- name: Prove owner-local staging equals the exact hosted complete-main tree");
 const build=ci.indexOf("- name: Construct disposable complete-main commit");
 const dependency=ci.indexOf("- name: Install existing application dependency lock");
 assert.ok(mark>build&&dependency>mark,"staging parity runs after building overlay and before app build");
 const block=ci.slice(mark,dependency);
 assert.match(block,/git fetch --quiet --no-tags \.uv022-main "\$base"/);
 assert.match(block,/--stage "\$dest" --expected-tree "\$hosted_tree"/);
 assert.match(block,/STAGED_COMPLETE_MAIN_HOSTED_TREE_MATCH_NOT_COMMISSIONED/);
 assert.match(block,/STAGED_COMPLETE_MAIN_NO_GO/);
 assert.match(block,/UV022_STAGING_AND_HOSTED_TREE_IDENTICAL_NO_DEPLOYMENT/);
 assert.match(block,/ADB_AUTO_COLLECT:\$V39_PHASE6_PROCESS_ARMED:\$V39_PHASE6_OWNER_APPROVED/);
 assert.doesNotMatch(block,/git push|workflow_dispatch|gh api|curl |psql |npm run dev/);
});

test("S171 hosted and local overlay selection includes every native compiler dependency and unsigned C2 geometry before build",{skip:!existsSync(workflow)},()=>{
 const {execFileSync}=process.getBuiltinModule("node:child_process");
 const local=readFileSync(new URL("../scripts/uv022-integration-plan.sh",import.meta.url),"utf8");
 const ci=readFileSync(workflow,"utf8");
 const scope=s=>s.match(/-- server\/collection tests scripts migrations config\/phase6b\/cycle-01[^\n)]+/)[0];
 assert.equal(scope(local),scope(ci));assert.match(scope(ci),/config\/phase6b\/cycle-02/);
 const pattern=s=>s.split("\n").find(l=>l.includes("server/collection/*.mjs|server/collection/original-lanes.d.mts")).trim().split(") ;;")[0];
 const p=pattern(ci);assert.equal(pattern(local),p);
 const required=["scripts/uv022-cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts","scripts/uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs","scripts/uv022-cycle-planning/phase5F8SegmentedSourceCoverage_v39.mjs","scripts/uv022-cycle-planning/phase5F8CrossoverCalendarFreezeGuard_v39.mjs","config/phase6b/cycle-02/unsigned-date-geometry.json","scripts/uv022-cycle2-native-plan-compiler.mjs","tests/uv022-cycle2-native-plan-compiler.test.mjs"];
 for(const file of required){assert(existsSync(new URL("../"+file,import.meta.url)),file);assert.equal(execFileSync("bash",["-c","case \"$1\" in "+p+") echo included;; *) echo omitted;; esac","fixture",file],{encoding:"utf8"}).trim(),"included",file)}
 assert(ci.indexOf("node --test tests/uv022-cycle2-native-plan-compiler.test.mjs")<ci.indexOf("Install existing application dependency lock"));
 assert.match(local,/cd "\$DEST" && node --test tests\/uv022-cycle2-native-plan-compiler.test.mjs/);
});
