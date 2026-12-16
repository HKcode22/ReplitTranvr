/**
 * Exact GitHub Actions SOURCE child routing: mutually exclusive paid jobs.
 * Static no-provider no-DB no-Github-POST regression.
 */
import {readFileSync} from "node:fs";
import {describe,it,expect} from "vitest";
const yaml=readFileSync(
 ".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","utf8");
const sourceEntrypoint=readFileSync(
 "scripts/v39_phase6_private_source_one_original_child_github_v39.mjs","utf8");
const uv022Workflow=readFileSync(
 ".github/workflows/uv022-offline.yml","utf8");
const LEGACY="exact-reviewed-source-child";
const PRIVATE="exact-private-source-existing-one-get-child";
const job=(name:string)=>{
 const start=yaml.indexOf("\n  "+name+":\n");
 if(start<0)throw Error("SOURCE_CHILD_JOB_ABSENT_"+name);
 const begin=start+name.length+5;
 const next=yaml.indexOf("\n  "+(name===LEGACY?PRIVATE:LEGACY)+":\n",begin);
 return yaml.slice(begin,next<0?undefined:next);
};
const getMode=(block:string)=>{
 const match=block.match(/^ {4}if: \$\{\{ ([^\n]+) \}\}$/m);
 if(!match)return null;
 const cond=match[1];
 const modes=[...cond.matchAll(/inputs\.private_transport == '(true|false|stored)'/g)].map(x=>x[1]);
 if(!modes.length)return null;
 return {condition:cond,modes};
};
const uv022PullRequestPaths=()=>{
 const start=uv022Workflow.indexOf("\n  pull_request:\n");
 const end=uv022Workflow.indexOf("\npermissions:",start);
 if(start<0||end<0)return [];
 return [...uv022Workflow.slice(start,end).matchAll(/^      - '([^']+)'$/gm)].map(x=>x[1]);
};
describe("original SOURCE one-paid-GET jobs remain mutually exclusive",()=>{
 it("requires exact false for checkout-local, exact true for protected private",()=>{
  const a=getMode(job(LEGACY)),b=getMode(job(PRIVATE));
  expect(a?.modes).toEqual(["false"]);
  expect(b?.modes).toEqual(["true","stored","stored"]);
  for(const x of [a,b]){
   expect(x?.condition).toContain("github.ref == 'refs/heads/main'");
   expect(x?.condition).toContain("github.event_name == 'workflow_dispatch'");
   expect(x?.condition).toContain(
    "inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'");
   expect(x?.condition).not.toMatch(/private_transport\s*!=/);
  }
  // Assert the exact Boolean branches, not merely occurrences of transport
  // strings. The second stored branch is DISARMED actor-only admission.
  const main="github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch' && ";
  const paid="inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'";
  const pre="inputs.confirm == 'ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER'";
  expect(a?.condition).toBe(main+paid+" && inputs.private_transport == 'false'");
  expect(b?.condition).toBe(main+"(("+paid+" && (inputs.private_transport == 'true' || inputs.private_transport == 'stored')) || ("+pre+" && inputs.private_transport == 'stored'))");
  const transports=["false","true","stored","","missing","unexpected"];
  for(const transport of transports){
   const selected=[a,b].filter(x=>x?.modes.includes(transport));
   expect(selected.length).toBe(["false","true","stored"].includes(transport)?1:0);
  }
 });
 it("rechecks exact mode BEFORE setup-node or any paid worker",()=>{
  const old=job(LEGACY),privateJob=job(PRIVATE);
  expect(old).toContain(
   "test \"$P6_PRIVATE_SOURCE_TRANSPORT_INPUT\" = 'false'");
  expect(privateJob).toContain(
   "test \"$P6_PRIVATE_SOURCE_TRANSPORT_INPUT\" = 'true'");
  for(const block of [old,privateJob]){
   expect(block).toContain(
    "P6_PRIVATE_SOURCE_TRANSPORT_INPUT: ${{ inputs.private_transport }}");
   expect(block.indexOf(
    "test \"$P6_PRIVATE_SOURCE_TRANSPORT_INPUT\"")).toBeGreaterThan(0);
   expect(block.indexOf(
    "test \"$P6_PRIVATE_SOURCE_TRANSPORT_INPUT\"")).toBeLessThan(
     block.indexOf("actions/setup-node@v4"));
   expect(block).toContain("test \"$GITHUB_RUN_ATTEMPT\" = '1'");
   expect(block).toContain("test \"$V39_PHASE5_FREEZE_SIGNED\" = '1'");
   expect(block).toContain("test \"$V39_PHASE5_SOURCE_RIGHTS_APPROVED\" = '1'");
  }
 });
 it("actor-only confirmation cannot reach any provider credential or actual observation",()=>{
  const b=job(PRIVATE),steps=b.split(/\n {6}- (?:name: |uses: )/).slice(1);
  const paid="inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'";
  const pre="inputs.confirm == 'ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER'";
  const providerSteps=steps.filter(x=>x.includes("secrets.AERODATABOX_API_KEY")||x.includes("v39_phase6_private_source_one_original_child_github_v39.mjs"));
  expect(providerSteps).toHaveLength(2);
  for(const step of providerSteps){expect(step).toContain(paid);expect(step).not.toContain(pre);}
  expect(b.slice(0,b.indexOf("    steps:"))).not.toContain("secrets.AERODATABOX_API_KEY");
  const only=steps.find(x=>x.startsWith("Admission for real actor preflight ONLY"));
  expect(only).toContain(pre);
  expect(only).toContain('test "$V39_PHASE6_PROCESS_ARMED" = 0');
  expect(only).not.toContain("secrets.");
  for(const step of steps.filter(x=>x.startsWith("Independently read actual committed")||x.startsWith("Review and publish later PRE"))){expect(step).toContain(paid);expect(step).not.toContain(pre);}
 });
 it("stored SOURCE retains paid approval while independent PRE has its own post-SOURCE admission",()=>{
  const b=job(PRIVATE),paid="Authenticate real private PG16 signed index",lane="Preflight independent PRE lane role",ready="Validate native PRE publication readiness before PRE work (NONPAID)";
  const gate=b.slice(b.indexOf("Reject unfinished release BEFORE"),b.indexOf("Admission for real actor preflight ONLY"));
  const paidAt=b.indexOf(paid),laneAt=b.indexOf(lane),readyAt=b.indexOf(ready);
  // Phase5B/6B independence: a PRE actor failure cannot veto an otherwise
  // authorized SOURCE. This does not remove SOURCE rights or budget admission.
  expect(paidAt).toBeGreaterThan(b.indexOf("Reject unfinished release BEFORE"));
  expect(laneAt).toBeGreaterThan(paidAt);
  expect(readyAt).toBeGreaterThan(laneAt);
  expect(gate).toContain("P6_PRIVATE_SOURCE_TRANSPORT_APPROVED");
  expect(gate).toContain("V39_PHASE5_SOURCE_RIGHTS_APPROVED");
  const paidStep=b.slice(paidAt,laneAt);
  expect(paidStep).toContain("inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'");
  expect(paidStep).toContain("V39_P5_SOURCE_DATABASE_URL");
  expect(paidStep).not.toContain("P6_PHASE7_PRE_READBACK_DATABASE_URL");
  expect(paidStep).not.toContain("P6_PHASE7_PRE_POLICY_BASE64");
  const pre=b.slice(readyAt,b.indexOf("Stop private PRE role processes"));
  expect(pre).toContain("ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER");
  expect(pre).toContain(" --preflight");
  expect(pre).not.toContain("secrets.AERODATABOX_API_KEY");
  expect(pre).toContain("P6_PHASE7_PRE_READBACK_DATABASE_URL");
  expect(pre).toContain("vars.P6_NATIVE_LATER_RUNTIME_ENABLED == '1'");
  expect(pre).toContain("vars.P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED == '1'");
  expect(pre).toContain("steps.original_source.outputs.source_no_content != 'true'");
 });
 it("private mode never falls back to old packet files and retains own PG16 review",()=>{
  const old=job(LEGACY),privateJob=job(PRIVATE);
  expect(old).toContain("scripts/v39_phase5_one_signed_day_source_child_github_owner_v39.ts");
  expect(old).not.toContain("scripts/v39_phase6_private_source_one_original_child_github_v39.mjs");
  expect(privateJob).toContain("scripts/v39_phase6_private_source_one_original_child_github_v39.mjs");
  expect(privateJob).not.toContain("scripts/v39_phase5_one_signed_day_source_child_github_owner_v39.ts");
  expect(privateJob).toContain("P6_PRIVATE_SOURCE_TRANSPORT_APPROVED");
  expect(privateJob).toContain("P6_PRIVATE_DAY_EPOCH_REVIEW_PINS_BASE64");
  expect(privateJob).toContain("P6_PRIVATE_SOURCE_QUERY_REVIEW_PINS_BASE64");
  expect(yaml).toContain("group: p5-source-child-${{ inputs.query_digest }}");
  expect(yaml).toContain("cancel-in-progress: false");
  expect(yaml).toContain("default: 'false'");
 });
 it("stored SOURCE invokes the UV022 runtime only after existing admission; other transports keep the existing child",()=>{
  const start=sourceEntrypoint.indexOf(
   'if(process.env.P6_PRIVATE_SOURCE_CHILD_RUNTIME_ENTRYPOINT==="1"){');
  expect(start).toBeGreaterThanOrEqual(0);
  const entry=sourceEntrypoint.slice(start),stored=entry.indexOf(
   'if(process.env.P6_PRIVATE_SOURCE_TRANSPORT_INPUT==="stored"){');
  const admitted=entry.indexOf(
   "const gate=admitP6PrivateSourceExistingChildRuntime(process.env);");
  const runtime=entry.indexOf(
   'await import("./uv022-source-runtime.mjs")');
  const uv022=entry.indexOf(
   "return runUv022StoredSourceChild(process.env,gate);");
  const legacy=entry.indexOf(
   "return runP6OnePrivateSourceOriginalGHChild(process.env,");
  expect(stored).toBeGreaterThanOrEqual(0);
  expect(admitted).toBeGreaterThan(stored);
  expect(runtime).toBeGreaterThan(admitted);
  expect(uv022).toBeGreaterThan(runtime);
  expect(legacy).toBeGreaterThan(uv022);
  expect(entry.slice(stored,legacy)).not.toContain(
   "runP6OnePrivateSourceOriginalGHChild");
  expect(entry).toContain(
   "if(out.uv022ExecutionHold===true)process.exitCode=2;");
 });
 it("runs the UV022 full-main checks when any protected runtime entrypoint changes",()=>{
  const paths=uv022PullRequestPaths();
  expect(paths.length).toBeGreaterThan(0);
  for(const path of [
   ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
   ".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",
   ".github/workflows/phase5-autonomous-clock-canary-no-provider.yml",
   ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
   "scripts/uv022-*.mjs",
   "scripts/uv022-integration-plan.sh",
   "scripts/v39_phase6_private_source_one_original_child_github_v39.mjs",
   "tests/phase5_source_child_private_legacy_exclusive_routing_v39.test.ts"
  ])expect(paths).toContain(path);
  expect(uv022Workflow).toContain("node --check scripts/v39_phase6_private_source_one_original_child_github_v39.mjs");
 });
});
