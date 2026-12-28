import {test} from "node:test";
import assert from "node:assert/strict";
import {dispatchWindow,outcomeQueryParts,outcomeRequestParts,outcomeSettings} from "../scripts/uv022-outcome-request-compose.mjs";

const s=outcomeSettings(),minute=60000,day=86400000,base=Date.parse("2027-03-10T00:00:00Z");

test("every flight of every window is asked about within two hours of leaving",()=>{
 // 120 is the longer length used when a day would need too many requests.
 for(const minutes of [s.queryMinutes,120])for(let from=base;from<base+day;from+=5*minute)for(const hours of [2,3,4]){
  const to=from+hours*3600000,parts=outcomeRequestParts(from,to,minutes,s);
  assert.equal(parts[0].from,from);assert.equal(parts.at(-1).to,to);
  parts.forEach((part,i)=>{
   if(i)assert.equal(part.from,parts[i-1].to);
   const {start}=dispatchWindow(part.to,s);
   assert.ok(part.to>part.from&&start>=part.to&&start-part.from<=120*minute,new Date(part.from).toISOString());
  });
 }
});
test("windows on four-hour marks, as Cycle 2 has, are asked about as before",()=>{
 for(let from=base;from<base+day;from+=4*3600000)
  assert.deepEqual(outcomeRequestParts(from,from+4*3600000,s.queryMinutes,s),outcomeQueryParts(from,from+4*3600000,s.queryMinutes));
});
test("a late evening window is cut before midnight",()=>{
 const at=hhmm=>Date.parse("2027-03-10T"+hhmm+":00Z");
 assert.deepEqual(outcomeRequestParts(at("22:00"),at("23:20"),80,s),[{from:at("22:00"),to:at("23:15")},{from:at("23:15"),to:at("23:20")}]);
});
