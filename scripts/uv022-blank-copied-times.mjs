// Amendment E section H: values copied from the flight provider may be kept for
// at most 7 days. Raw responses and the population table are already blanked on
// that clock; this blanks the exact scheduled departure time (and the cutoff
// worked out from it) left in the four queue and snapshot tables.
//
// Nothing is deleted. Each old time becomes the next UTC midnight plus one
// microsecond, the cutoff moves by the same amount, and the run is rolled back
// unless every row and every other column is exactly as before. Without --apply
// it always rolls back.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-blank-copied-times.mjs [--apply]
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";

export const COPIED_TIMES=[
 {table:"clean.phase5_cd_pre_task_v39",time:"selected_native_t_utc",cutoff:"prediction_cutoff_utc"},
 {table:"clean.phase5_cd_pre_admission_receipt_v39",time:"selected_native_t_utc",cutoff:"prediction_cutoff_utc"},
 {table:"clean.flight_snapshots",time:"selected_t_milestone_utc",cutoff:"prediction_cutoff_utc"},
 {table:"clean.phase5_t24_postcommit_witness_v39",time:"selected_t_native_utc",cutoff:"t24_cutoff_utc"},
];
export const KEEP_DAYS=6;

// A real scheduled time is a whole minute, so the extra microsecond marks a
// blanked one and a second run leaves it alone.
export const notBlanked=time=>time+"<>date_trunc('day',"+time+")+interval '1 microsecond'";
const blank=time=>"date_trunc('day',"+time+")+interval '1 day 1 microsecond'";
const ENABLE={O:"ENABLE TRIGGER",A:"ENABLE ALWAYS TRIGGER",R:"ENABLE REPLICA TRIGGER"};
const quote=name=>'"'+String(name).replaceAll('"','""')+'"';

const TRIGGERS="SELECT tgname,tgenabled FROM pg_trigger WHERE tgrelid=$1::regclass AND NOT tgisinternal ORDER BY tgname";
// Rows, and one digest over every column except the two being blanked.
const fingerprint=({table,time,cutoff})=>"SELECT count(*)::int AS rows,md5(coalesce(string_agg(h,'' ORDER BY h),'')) AS rest FROM "+
 "(SELECT md5((to_jsonb(x)-'"+time+"'-'"+cutoff+"')::text) AS h FROM "+table+" x) s";

export async function blankCopiedTimes(client,{apply=false,keepDays=KEEP_DAYS}={}){
 if(!Number.isInteger(keepDays))throw new Error("UV022_BLANK_KEEP_DAYS");
 const tables={};
 await client.query("BEGIN");
 try{
  await client.query("SET LOCAL TimeZone='UTC'");
  await client.query("SET LOCAL lock_timeout='3s'");
  await client.query("SET LOCAL statement_timeout='60s'");
  for(const target of COPIED_TIMES){
   const {table,time,cutoff}=target,name=table.slice("clean.".length);
   if(!(await client.query("SELECT to_regclass($1) AS t",[table])).rows[0].t){tables[name]="ABSENT";continue}
   const where=time+"<=clock_timestamp()-make_interval(days=>"+keepDays+") AND "+notBlanked(time);
   const due=(await client.query("SELECT count(*)::int AS n FROM "+table+" WHERE "+where)).rows[0].n;
   // Nothing due takes no lock.
   if(!due){tables[name]=0;continue}
   // No writer can touch the table until this transaction ends, so no one
   // else ever sees the guard switched off.
   await client.query("LOCK TABLE "+table+" IN SHARE ROW EXCLUSIVE MODE");
   const guards=(await client.query(TRIGGERS,[table])).rows;
   const before=(await client.query(fingerprint(target))).rows[0];
   const on=guards.filter(g=>g.tgenabled!=="D");
   for(const g of on)await client.query("ALTER TABLE "+table+" DISABLE TRIGGER "+quote(g.tgname));
   const changed=(await client.query("UPDATE "+table+" SET "+time+"="+blank(time)+","+cutoff+"="+cutoff+"+(("+blank(time)+")-"+time+") WHERE "+where)).rowCount;
   for(const g of on)await client.query("ALTER TABLE "+table+" "+ENABLE[g.tgenabled]+" "+quote(g.tgname));
   const after=(await client.query(fingerprint(target))).rows[0];
   const restored=(await client.query(TRIGGERS,[table])).rows;
   if(after.rows!==before.rows||after.rest!==before.rest)throw new Error("UV022_BLANK_OTHER_DATA_CHANGED");
   if(JSON.stringify(restored)!==JSON.stringify(guards))throw new Error("UV022_BLANK_GUARD_NOT_RESTORED");
   tables[name]=changed;
  }
  await client.query(apply?"COMMIT":"ROLLBACK");
 }catch(e){
  await client.query("ROLLBACK").catch(()=>{});
  throw e;
 }
 return {status:apply?"UV022_COPIED_TIMES_BLANKED":"UV022_COPIED_TIMES_DRY_RUN_ROLLED_BACK",tables};
}

async function main(){
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL),connectionTimeoutMillis:8000,
  query_timeout:90000,application_name:"uv022_blank_copied_times"});
 await client.connect();
 try{console.log(JSON.stringify(await blankCopiedTimes(client,{apply:process.argv.includes("--apply")})))}
 finally{await client.end().catch(()=>{})}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UV022_BLANK_FAILED "+(e?.code??""));process.exitCode=1});
