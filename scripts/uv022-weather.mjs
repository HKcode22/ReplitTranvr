// Run on every record wake, beside the record job. The reports are kept with their
// times in the data branch's history. No record waits for them or names them, and
// Cycle 2 rows keep no airport or time of day, so these files cannot be joined to
// those rows. Weather reaches a row only through the signed field proof.
//   collect <dir>   airports of the windows coming up, then their NOAA reports
//   publish <dir>   commit them to the data branch (the only step with a token)
// Weather is optional: any failure is reported and the records go on without it.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdirSync,readFileSync,readdirSync,writeFileSync,existsSync,copyFileSync,mkdtempSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {collectWeather,createStoredWeatherReader,WEATHER_BRANCH,WEATHER_REVIEW} from "../server/collection/weather-store.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_WEATHER_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");

// A fresh commit alone is not evidence that every upcoming airport was fetched.
import {snapshotCoversAirports} from "../server/collection/weather-snapshot-coverage.mjs";
export {snapshotIsRecent,SNAPSHOT_EVERY_MS} from "../server/collection/weather-snapshot-coverage.mjs";

// Windows whose flights can reach a cutoff soon. A 24-hour record's cutoff is 24 hours
// before its window starts, so the look-ahead must reach past 24 hours. With 9 hours the
// first day's 24-hour records were kept with no weather at all (Dec 31, 2026).
export const WEATHER_LOOKAHEAD_HOURS=27;
export const UPCOMING_AIRPORTS_SQL=
 "SELECT DISTINCT airport_icao FROM clean.phase5_fids_allowed_query_v39 "+
 "WHERE service_window_end_utc>clock_timestamp()+interval '1 hour' "+
 "AND service_window_start_utc<clock_timestamp()+interval '"+WEATHER_LOOKAHEAD_HOURS+" hours'";

async function upcomingAirports(env){
 const {createProtectedRuntimePorts,loadProtectedRolePlan}=await import("../server/collection/protected-runtime.mjs");
 const raw=Buffer.from(env.UV022_PROTECTED_ROLE_PLAN_BASE64??"","base64");
 need(hash(raw)===env.UV022_PROTECTED_ROLE_PLAN_SHA256,"ROLE_PLAN_PIN");
 const plan=loadProtectedRolePlan(raw,env.UV022_PROTECTED_ROLE_PLAN_SHA256);
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
 need(plan.reviewedCodeSha===code&&plan.roles.SOURCE_WRITE,"ROLE_PLAN_SCOPE");
 const name=plan.roles.SOURCE_WRITE.databaseUrlEnv;
 const ports=createProtectedRuntimePorts({plan,env:{[name]:env[name]},actualCodeSha:code});
 // The same login the outcome job reads this table with, read only.
 try{
  need(await ports.commission(["SOURCE_WRITE"])===true,"READER");
  const c=await ports.get("SOURCE_WRITE").connect();
  try{
   await c.query("BEGIN READ ONLY");
   const {rows}=await c.query(UPCOMING_AIRPORTS_SQL);
   await c.query("COMMIT");
   return rows.map(r=>r.airport_icao);
  }finally{c.release(true)}
 }finally{await ports.close()}
}

const git=(args,options={})=>execFileSync("git",args,{stdio:["ignore","pipe","ignore"],timeout:30000,...options});

/** The newest committed snapshot, or null while there is none. */
export function branchSnapshot({cwd=process.cwd(),remote="origin",branch=WEATHER_BRANCH,maxAgeMs=60000}={}){
 let held=null,at=0;
 return async()=>{
  if(Date.now()-at<maxAgeMs)return held;
  at=Date.now();
  try{
   git(["fetch","--quiet","--depth=1",remote,branch],{cwd});
   const commit=git(["rev-parse","FETCH_HEAD"],{cwd,encoding:"utf8"}).trim();
   const show=file=>git(["show",commit+":"+file],{cwd,maxBuffer:2000000});
   held={index:JSON.parse(show("index.json").toString("utf8")),
    committedAtUtc:new Date(git(["show","-s","--format=%cI",commit],{cwd,encoding:"utf8"}).trim()).toISOString(),
    readFile:async file=>{need(/^(metar|taf)-[0-9]{3}\.json$/.test(file),"FILE");return show(file)}};
  }catch{held=null}
  return held;
 };
}

export function reviewedWeatherReader(options){
 return createStoredWeatherReader({load:branchSnapshot(options),
  reviewSha256:hash(readFileSync(join(options?.cwd??process.cwd(),WEATHER_REVIEW)))});
}

/** Commits the collected files in `dir` on top of the data branch. */
export function publishWeather({dir,base,url,author="HKcode22 <HKcode22@users.noreply.github.com>"}){
 // A new directory each time, so nothing has to be cleared first.
 const work=mkdtempSync(join(base,"uv022-weather-work-"));
 const run=args=>git(["-C",work,...args]);
 git(["init","--quiet",work]);
 let exists=true;
 try{run(["fetch","--quiet","--depth=1",url,WEATHER_BRANCH]);run(["checkout","--quiet","-B",WEATHER_BRANCH,"FETCH_HEAD"]);}
 catch{exists=false;run(["checkout","--quiet","--orphan",WEATHER_BRANCH]);}
 for(const file of readdirSync(dir))copyFileSync(join(dir,file),join(work,file));
 run(["add","--all"]);
 const [,name,email]=author.match(/^(.*) <(.*)>$/);
 run(["-c","user.name="+name,"-c","user.email="+email,"commit","--quiet","--allow-empty","-m","weather snapshot"]);
 run(["push","--quiet",url,"HEAD:refs/heads/"+WEATHER_BRANCH]);
 return {created:!exists};
}

async function main(env){
 const [mode,dir]=process.argv.slice(2);
 need(["collect","publish"].includes(mode)&&dir,"ARGUMENTS");
 if(mode==="collect"){
  const airports=await upcomingAirports(env);
  if(snapshotCoversAirports(await branchSnapshot({maxAgeMs:0})(),airports))
   return console.log(JSON.stringify({status:"WEATHER_RECENT",airports:airports.length}));
  const {index,files,failed}=await collectWeather(airports);
  mkdirSync(dir,{recursive:true});
  for(const [file,bytes] of files)writeFileSync(join(dir,file),bytes);
  writeFileSync(join(dir,"index.json"),JSON.stringify(index));
  console.log(JSON.stringify({status:"WEATHER_COLLECTED",airports:airports.length,batches:files.size,failed}));
  if(failed)console.log("::warning::UV022 weather: "+failed+" report batch(es) not fetched");
 }else{
  if(!existsSync(join(dir,"index.json"))||!JSON.parse(readFileSync(join(dir,"index.json"),"utf8")).entries.length)
   return console.log(JSON.stringify({status:"NO_WEATHER_TO_PUBLISH"}));
  need(env.GH_TOKEN&&env.GITHUB_REPOSITORY&&env.RUNNER_TEMP,"PUBLISH_ENV");
  publishWeather({dir,base:env.RUNNER_TEMP,
   url:"https://x-access-token:"+env.GH_TOKEN+"@github.com/"+env.GITHUB_REPOSITORY+".git"});
  console.log(JSON.stringify({status:"WEATHER_PUBLISHED"}));
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.env).catch(e=>{
 const s=String(e?.message??"");
 const reason=/^UV022_[A-Z0-9_]+$/.test(s)?s:"OTHER";
 console.log(JSON.stringify({status:"WEATHER_UNAVAILABLE",reason}));
 console.log("::warning::UV022 weather not saved: "+reason);
});
