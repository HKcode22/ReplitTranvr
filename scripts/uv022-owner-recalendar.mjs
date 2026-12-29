// Owner step for a postponed cycle: witness the seed record and sign the new
// calendar, in one run, with the owner's own keys.
//   node --import tsx scripts/uv022-owner-recalendar.mjs <stage-settings.json> [key folder ...]
//   add --new-keys <folder> only if the earlier keys no longer exist.
// Private keys are read (or made) on this machine and never printed. The one
// line it prints holds only public keys, signatures and digests.
import {createHash,createPrivateKey,createPublicKey,generateKeyPairSync} from "node:crypto";
import {chmodSync,existsSync,mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from "node:fs";
import {homedir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {assembleSeedWitnessAttestation} from "./uv022-owner-seed-witness-assemble.mjs";
import {assembleCalendarSignature} from "./uv022-owner-calendar-sign.mjs";
import {buildActualCycleTwoReviewCandidate} from "./uv022-cycle2-review-candidate.mjs";
import {buildStage} from "./uv022-cycle-stage.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_RECALENDAR_"+c)};
const hash=x=>createHash("sha256").update(x).digest("hex");
export const fingerprint=pem=>hash(createPublicKey(pem).export({type:"spki",format:"der"}));

/** Every Ed25519 private key under the folders, by public fingerprint. */
export function findKeys(folders,depth=4){
 const found=new Map();
 const walk=(dir,left)=>{
  let names;try{names=readdirSync(dir,{withFileTypes:true})}catch{return}
  for(const n of names){
   const path=join(dir,n.name);
   if(n.isDirectory()){if(left>0&&!["node_modules",".git",".cache",".npm"].includes(n.name))walk(path,left-1)}
   else if(n.isFile()){
    try{
     if(statSync(path).size>20000)continue;
     // By content, whatever the file is called; JSON keeps newlines escaped.
     for(const block of readFileSync(path,"utf8").match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g)||[]){
      const pem=block.replace(/\\n/g,"\n")+"\n";
      try{if(createPrivateKey(pem).asymmetricKeyType==="ed25519")found.set(fingerprint(pem),pem)}catch{/* not a readable key */}
     }
    }catch{/* not a readable key */}
   }
  }
 };
 for(const f of folders)walk(resolve(f),depth);
 return found;
}

export function makeKeys(folder){
 mkdirSync(folder,{recursive:true,mode:0o700});
 return Object.fromEntries(["cycle-seed-witness","cycle-calendar-signer"].map(name=>{
  const path=join(folder,name+".pem");
  need(!existsSync(path),"KEY_FILE_EXISTS_"+path);
  const pem=generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"});
  writeFileSync(path,pem,{mode:0o600,flag:"wx"});chmodSync(path,0o600);
  return [name,pem];
 }));
}

export function recalendar({root,settings,witnessKeyPem,signerKeyPem}){
 const read=p=>readFileSync(resolve(root,p));
 const next=settings.next;
 need(next?.geometry&&next.frame&&next.seed,"SETTINGS_WITHOUT_A_NEXT_CALENDAR");
 const earlier=JSON.parse(read(settings.seedWitness)).witness;
 const seed=JSON.parse(read(next.seed));
 const signed=assembleSeedWitnessAttestation({witnessKeyPem,seed,geometrySha256:seed.frozenGeometrySha256,
  frameSha256:seed.frameSha256,excludedSignerFingerprints:earlier.excludedSignerFingerprints});
 const witness={witnessPublicKeyPem:signed.wire.witnessPublicKeyPem,signatureBase64:signed.wire.signatureBase64,
  witnessFingerprintSha256:fingerprint(witnessKeyPem),excludedSignerFingerprints:earlier.excludedSignerFingerprints};
 const rights=hash(read(settings.providerRights));
 const x=buildActualCycleTwoReviewCandidate(root,{witnessPublicKeyPem:witness.witnessPublicKeyPem,
  witnessSignatureBase64:witness.signatureBase64,excludedSignerFingerprints:witness.excludedSignerFingerprints},
  rights,undefined,settings.apiUnitsRemainingAtReview,undefined,next);
 need(x.receipt.independentSeedWitnessVerified&&x.receipt.providerRightsVerified,"SEED_WITNESS_OR_RIGHTS_NOT_VERIFIED");
 const manifestSha256=x.stage.manifestSha256,calendarSha256=x.stage.calendarSha256;
 const calendar=assembleCalendarSignature({signerKeyPem,calendarDraftSha256:calendarSha256,manifestSha256,excludedSignerFingerprints:[]});
 return {schema:"travnr.uv022.recalendar.v1",geometry:next.geometry,witness,manifestSha256,calendarSha256,
  calendarSignerFingerprintSha256:fingerprint(signerKeyPem),
  calendarSignature:Buffer.from(JSON.stringify({wire:calendar.wire})).toString("base64"),
  firstRequestUtc:x.receipt.firstRequestUtc,budgetUnits:x.receipt.historicalBudgetUnits};
}

/** The settings the signed result leads to, and the cost digest they give. */
export function signedSettings({root,settings,result,witnessPath}){
 const {next,nextGeometry,...rest}=settings;
 const updated={...rest,geometry:next.geometry,frame:next.frame,seed:next.seed,seedWitness:witnessPath,
  signedManifestSha256:result.manifestSha256,signedCalendarSha256:result.calendarSha256,
  calendarSignerFingerprintSha256:result.calendarSignerFingerprintSha256};
 const stage=buildStage({root,settings:updated,codeSha40:"0".repeat(40)});
 return {...updated,signedCostSha256:stage.costSha256};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const args=process.argv.slice(2),at=args.indexOf("--new-keys");
  const fresh=at>=0?args.splice(at,2)[1]:undefined;
  need(args.length>=1&&(at<0||fresh),"USAGE_SETTINGS_THEN_KEY_FOLDERS");
  const root=resolve(new URL("..",import.meta.url).pathname);
  const settings=JSON.parse(readFileSync(resolve(root,args[0]),"utf8"));
  let witnessKeyPem,signerKeyPem;
  if(fresh){
   const made=makeKeys(resolve(fresh));
   witnessKeyPem=made["cycle-seed-witness"];signerKeyPem=made["cycle-calendar-signer"];
   console.error("New keys written to "+resolve(fresh)+". Keep that folder.");
  }else{
   const keys=findKeys(args.length>1?args.slice(1):[homedir(),process.cwd(),"/tmp"]);
   const earlier=JSON.parse(readFileSync(resolve(root,settings.seedWitness),"utf8")).witness;
   witnessKeyPem=keys.get(earlier.witnessFingerprintSha256);signerKeyPem=keys.get(settings.calendarSignerFingerprintSha256);
   need(witnessKeyPem,"SEED_WITNESS_KEY_NOT_FOUND_"+earlier.witnessFingerprintSha256.slice(0,8));
   need(signerKeyPem,"CALENDAR_KEY_NOT_FOUND_"+settings.calendarSignerFingerprintSha256.slice(0,8));
  }
  console.log("UV022_RECALENDAR "+Buffer.from(JSON.stringify(recalendar({root,settings,witnessKeyPem,signerKeyPem}))).toString("base64"));
 }catch(e){console.error(/^UV022_[A-Za-z0-9_/.-]+$/.test(e?.message??"")?e.message:"UV022_RECALENDAR_FAILED "+(e?.code??""));process.exitCode=2}
}
