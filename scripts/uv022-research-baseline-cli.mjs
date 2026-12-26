// G17/P7-0: callable path for the existing conditional baseline core.
// Synthetic/fixture input only; the schema itself forbids flight, route,
// airport or other provider-identifying feature names, so no real retained
// data or dataset authority can pass through this tool. Not a release path:
// trainingAuthorized/modelReleaseAuthorized/adequacyVerified/testEvaluated
// remain false in every report this prints.
import {readFileSync} from "node:fs";
import {isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {researchDigest} from "../server/collection/packet.mjs";
import {fitConditionalBaselineCore} from "../server/collection/research-baseline.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_BASELINE_CLI_"+c)};
export function runConditionalBaselineFromBytes(inputBytes,observedAtUtc){
 need(Buffer.isBuffer(inputBytes)&&inputBytes.length>=2&&inputBytes.length<=2000000,"INPUT_SIZE");
 let input;
 try{input=JSON.parse(inputBytes.toString("utf8"))}catch{throw Error("UV022_BASELINE_CLI_JSON")}
 const digest=researchDigest(input);
 return fitConditionalBaselineCore(input,digest,observedAtUtc);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [path,observedAtUtc]=process.argv.slice(2);
  need(typeof path==="string"&&isAbsolute(path)&&typeof observedAtUtc==="string","USAGE");
  const report=runConditionalBaselineFromBytes(readFileSync(path),observedAtUtc);
  console.log(JSON.stringify(report));
 }catch(e){console.error(/^UV022_BASELINE(_CLI)?_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_BASELINE_CLI_HOLD");process.exitCode=2}
}
