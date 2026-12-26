// G17/P7-0: callable path for the existing conditional baseline core.
// This CLI accepts only an explicit synthetic-fixture envelope. The envelope
// is a caller declaration, not scientific authority or proof of provenance;
// the actual rights-cleared Packet B boundary remains outside this tool. The
// core schema also rejects the known provider/identity field names. Not a
// release path:
// trainingAuthorized/modelReleaseAuthorized/adequacyVerified/testEvaluated
// remain false in every report this prints.
import {readFileSync} from "node:fs";
import {isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
import {researchDigest} from "../server/collection/packet.mjs";
import {fitConditionalBaselineCore} from "../server/collection/research-baseline.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_BASELINE_CLI_"+c)};
const envelopeKeys=["format","fixture"];
const fixtureFormat="v39.uv022.synthetic-baseline-fixture.v1";
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const parseEnvelope=bytes=>{
 need(Buffer.isBuffer(bytes)&&bytes.length>=2&&bytes.length<=2000000,"INPUT_SIZE");
 let envelope;
 try{envelope=JSON.parse(bytes.toString("utf8"))}catch{throw Error("UV022_BASELINE_CLI_JSON")}
 need(plain(envelope)&&Object.keys(envelope).sort().join("|")===envelopeKeys.slice().sort().join("|")&&envelope.format===fixtureFormat&&plain(envelope.fixture),"SYNTHETIC_ENVELOPE");
 return envelope.fixture;
};
export function runConditionalBaselineFromBytes(inputBytes,observedAtUtc){
 const input=parseEnvelope(inputBytes);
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
