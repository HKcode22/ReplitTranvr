// Authentic B0062 contract parity: every successor limit the owner rollover
// candidate accepts must lie inside the range the live clean.adb_phase6_authorization
// CHECK constraints permit, and every candidate field must be a real column.
// Runs after the frozen baseline is loaded into the disposable local CI database.
import assert from "node:assert/strict";
import pg from "pg";
import {successorFields,successorLimits} from "../scripts/uv022-cycle-authority-rollover.mjs";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
const INT_MIN=-2147483648,INT_MAX=2147483647,table="clean.adb_phase6_authorization";
const pool=new pg.Pool({host:"127.0.0.1",port:5432,database:"neondb",ssl:false,user:"postgres",password:process.env.PGPASSWORD,max:1,connectionTimeoutMillis:5000});
try{
 const defs=(await pool.query("SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid=$1::regclass AND contype='c'",[table])).rows.map(r=>r.def);
 assert.ok(defs.length>=10,"DDL_CHECKS_MISSING");
 const columns=new Set((await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='clean' AND table_name='adb_phase6_authorization'")).rows.map(r=>r.column_name));
 for(const f of successorFields)assert.ok(columns.has(f),"CANDIDATE_FIELD_NOT_A_COLUMN:"+f);
 const ddlRange=col=>{
  let lo=INT_MIN,hi=INT_MAX;
  for(const def of defs)for(const m of def.matchAll(new RegExp("\\b"+col+" (>=|<=|>|<|=) (-?\\d+)","g"))){
   const n=Number(m[2]);
   if(m[1]===">=")lo=Math.max(lo,n);
   else if(m[1]===">")lo=Math.max(lo,n+1);
   else if(m[1]==="<=")hi=Math.min(hi,n);
   else if(m[1]==="<")hi=Math.min(hi,n-1);
   else{lo=Math.max(lo,n);hi=Math.min(hi,n)}
  }
  return [lo,hi];
 };
 const inside=(lo,hi,[dl,dh])=>lo>=dl&&hi<=dh;
 assert.deepEqual(ddlRange("alert_cap_per_parent_day"),[1900,1900]);
 assert.deepEqual(ddlRange("protected_alert_floor"),[1000,INT_MAX]);
 assert.equal(inside(1800,1800,ddlRange("alert_cap_per_parent_day")),false);
 for(const [col,[lo,hi]] of Object.entries(successorLimits))assert.ok(inside(lo,hi,ddlRange(col)),`CANDIDATE_RANGE_EXCEEDS_DDL:${col}:[${lo},${hi}] vs [${ddlRange(col)}]`);
 console.log("UV022_F018_AUTHORITY_DDL_PARITY_CANDIDATE_LIMITS_INSIDE_LIVE_CHECKS_PASS_NO_PROVIDER");
}finally{await pool.end()}
