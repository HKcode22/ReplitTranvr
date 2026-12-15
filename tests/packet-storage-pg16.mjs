// Disposable exact historical Phase7 DDL compatibility, not production
// commissioning or a claim that Stage14 already invokes this writer.
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import pg from "pg";
import {buildCanonicalPreFragment,buildWitnessedConditionalBundle,validateCanonicalPreFragment} from "../server/collection/packet.mjs";
import {cfg,policy,scope,evidence,stored} from "./packet-fixture.mjs";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_PACKET_STORAGE_ONLY");
const db=new pg.Client({host:"127.0.0.1",port:5432,user:"postgres",database:"neondb",password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000});
const h=x=>createHash("sha256").update(x).digest("hex");
try{
 await db.connect();
 const check=(await db.query("SELECT current_database() db,current_setting('server_version_num')::int ver")).rows[0];assert.equal(check.db,"neondb");assert.equal(Math.floor(check.ver/10000),16);
 // Fixture-only direct table insert tests shape and exact bytes. Real
 // PRE admission via persist_bound_pre_fragment_v39 remains a separate test.
 const group=randomUUID(),fragments=[];
 for(const horizon of ["T-24h","T-6h"]){
  const s=scope(horizon),f=buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",s.selectedNativeTUtc,"AERODATABOX_FIDS")]),row=f.packet.rows[0];
  const canonical=(await db.query("SELECT phase7_private.canonical_pre_jsonb_v39($1::jsonb) bytes",[f.bytes])).rows[0].bytes;assert.equal(canonical,f.bytes);
  await db.query("INSERT INTO phase7_private.pre_fragment_v39(row_id,group_id,horizon,cohort_bucket,split,contract_sha256,profile_sha256,research_expiry_utc,packet_sha256,packet_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[row.releaseRowId,group,horizon,row.cohortBucket,row.split,cfg.review.contractSha256,cfg.review.profileSha256,cfg.contract.researchExpiryUtc,f.packetSha256,Buffer.from(f.bytes)]);
  const read=(await db.query("SELECT packet_sha256,packet_bytes FROM phase7_private.pre_fragment_v39 WHERE row_id=$1",[row.releaseRowId])).rows[0];assert.equal(read.packet_sha256,h(read.packet_bytes));assert.equal(read.packet_bytes.toString(),f.bytes);
  const storedFragment={...stored(f,group),packet:JSON.parse(read.packet_bytes.toString())};assert.deepEqual(validateCanonicalPreFragment(policy,storedFragment),row);fragments.push(storedFragment);
 }
 const x=buildWitnessedConditionalBundle(policy,fragments,{policySha256:h("synthetic conditional policy"),associationReviewSha256:h("synthetic association"),value:1}),args=[group,x.bundleSha256,h("synthetic approval"),x.rowCount,x.researchExpiryUtc,Buffer.from(x.bytes)];
 await db.query("INSERT INTO phase7_private.derived_release_bundle_v39(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",args);
 const read=(await db.query("SELECT bundle_sha256,payload_bytes,row_count FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[group])).rows[0];assert.equal(read.bundle_sha256,h(read.payload_bytes));assert.equal(read.payload_bytes.toString(),x.bytes);assert.equal(read.row_count,2);
 const bad=structuredClone(x.bundle);bad.packet.packetId=randomUUID();bad.conditional.rows[0].value=2;const bytes=Buffer.from(JSON.stringify(bad));
 await assert.rejects(db.query("INSERT INTO phase7_private.derived_release_bundle_v39(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",[bad.packet.packetId,h(bytes),args[2],2,args[4],bytes]),e=>e.code==="23514");
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,1);
 console.log("UV022_AUTHENTIC_PHASE7_PACKET_BYTES_V0116_CONDITIONAL_STORAGE_PASS_TWO_FRAGMENTS_ONE_SYNTHETIC_BUNDLE_NO_PROVIDER");
}finally{await db.end();}
