// AUTO-1: digest of the exact code that generates a successor cycle. A standing authorization binds this
// digest, so changing any generator file invalidates the authorization until the owner re-signs.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
export const GENERATOR_FILES=Object.freeze([
 "scripts/uv022-cycle2-native-plan-compiler.mjs","scripts/uv022-cycle2-native-date-parity.mjs",
 "server/collection/cycle-seed-beacon.mjs","server/collection/standing-authorization.mjs",
 "scripts/uv022-cycle-successor.mjs","server/lib/disruption/phase5CorrectedPairDateGeometryProposal_v39.ts"]);
export function computeGeneratorSha256(root=process.cwd()){
 const parts=GENERATOR_FILES.map(f=>f+":"+createHash("sha256").update(readFileSync(join(root,f))).digest("hex"));
 return createHash("sha256").update(parts.join("\n")).digest("hex");
}
