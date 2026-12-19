// Complete-main disposable PG16 only. Exercise the staged native bitemporal
// reader through the reviewed PRE handoff under a separate SELECT-only login.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import pg from "pg";
import {bindReviewedPreSupplementalConnection} from "../server/collection/adsb-pre.mjs";

const url="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.UV022_DISPOSABLE_HISTORY_PROBE!=="1"||
 process.env.DATABASE_URL!==url||process.env.ADB_AUTO_COLLECT!=="0"||
 process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
 [process.env.AERODATABOX_API_KEY,process.env.RAPIDAPI_KEY,process.env.AERODATABOX_WEBHOOK_SECRET,
  process.env.V39_P5_SOURCE_DATABASE_URL,process.env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL].some(Boolean))
 throw Error("UV022_HISTORY_DISPOSABLE_ONLY");
const admin=new pg.Pool({connectionString:url,max:1});
const reader=new pg.Pool({host:"127.0.0.1",port:5432,database:"neondb",user:"uv022_history_ci",
 password:"uv022_history_fixture_only",ssl:false,max:1,connectionTimeoutMillis:5000});
const hash=x=>createHash("sha256").update(x).digest("hex");
const issue="2026-12-20T05:55:00.000Z",early="2026-12-20T05:00:00.000Z",
 native="2026-12-20T12:00:00.000Z",cutoff="2026-12-20T06:00:00.000Z";
const entity="uv022-fixture-WSSS-YSSY",field="prior_route_departure_delay_median_minutes";
try{
 const {createP7ReviewedHistoryAsOfReadback}=await import("../server/lib/disruption/historicalFeatureStore_v3.ts");
 const who=(await admin.query("SELECT current_database() db,current_setting('server_version_num')::int ver")).rows[0];
 assert.equal(who.db,"neondb");assert.ok(who.ver>=160000&&who.ver<170000);
 await admin.query("CREATE ROLE uv022_history_ci LOGIN PASSWORD 'uv022_history_fixture_only' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
 await admin.query("GRANT USAGE ON SCHEMA clean TO uv022_history_ci");
 await admin.query("GRANT SELECT ON clean.historical_feature_store TO uv022_history_ci");
 const identity=(await reader.query("SELECT current_user actor,has_table_privilege(current_user,'clean.historical_feature_store','INSERT') can_write")).rows[0];
 assert.equal(identity.actor,"uv022_history_ci");assert.equal(identity.can_write,false);
 const insert="INSERT INTO clean.historical_feature_store(entity_type,entity_id,feature_name,feature_value,source,source_version,source_timestamp,information_available_at,valid_from,valid_to,payload_sha256) VALUES('route',$1,$2,$3,'fixture archive','v1',$4,$5,$6,$7,$8)";
 await admin.query(insert,[entity,field,-12,early,early,early,null,hash("reviewed original")]);
 // A later valid-from row was not available by issue time. A second row
 // expired at issue time. Neither may supersede the eligible original.
 await admin.query(insert,[entity,field,99,early,"2026-12-20T05:56:00.000Z","2026-12-20T05:30:00.000Z",null,hash("late")]);
 await admin.query(insert,[entity,field,88,early,early,"2026-12-20T05:40:00.000Z",issue,hash("expired")]);
 const entry={originIcao:"WSSS",destinationIcao:"YSSY",observedAtUtc:early,publishedAtUtc:early,
  availableAtUtc:early,validFromUtc:early,validToUtc:null,evidenceSha256:hash("reviewed original"),
  field,value:-12,supportCount:5,coverageComplete:true};
 const historyBytes=Buffer.from(JSON.stringify([entry]));
 const receipt={memberKey:"leg:history-pg16",originIcao:"WSSS",destinationIcao:"YSSY",
  predictionIssueUtc:issue,selectedNativeTUtc:native,cutoffUtc:cutoff,horizon:"T-6h",historyBytes,
  reviewedHistorySha256:hash(historyBytes),reviewedRightsSha256:hash("rights review"),
  reviewedHistoryPolicySha256:hash("policy"),independentHistoryReviewAccepted:true,
  independentRightsReviewAccepted:true,independentlyAuthenticated:true,manifestSha256:hash("manifest"),
  rightsSha256:hash("rights"),reviewedRouteEntityId:entity};
 const claim={flightInstanceId:receipt.memberKey,selectedNativeTUtc:native,horizon:"T-6h",cutoffUtc:cutoff,
  manifestSha256:receipt.manifestSha256,rightsSha256:receipt.rightsSha256};
 const args={claim,permit:{airportIcao:"WSSS"},fieldNames:[field],signal:new AbortController().signal};
 const readHistoricalAsOfRows=createP7ReviewedHistoryAsOfReadback(reader);
 const bind=r=>bindReviewedPreSupplementalConnection({reviewedSupplementalSources:{
  readReviewedHistory:async()=>r,readHistoricalAsOfRows}});
 const found=await bind(receipt)(args);
 assert.equal(found.length,1);assert.equal(found[0].value,-12);assert.equal(found.unavailableSources,0);
 const changedBytes=Buffer.from(JSON.stringify([{...entry,value:99}]));
 const mismatch=await bind({...receipt,historyBytes:changedBytes,reviewedHistorySha256:hash(changedBytes)})(args);
 assert.equal(mismatch.length,0);assert.equal(mismatch.unavailableSources,1);
 console.log("UV022_NATIVE_HISTORY_PG16_ASOF_RESTRICTED_READBACK_PASS");
}finally{await Promise.all([reader.end(),admin.end()])}
