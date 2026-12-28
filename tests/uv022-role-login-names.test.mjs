import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

// One role plan serves every protected job, so a role has one database login
// name. A job that asks for the same role under another name refuses to start.
test("every script asks for each database role under the same login name",()=>{
 const names=new Map(),dir=new URL("../scripts/",import.meta.url);
 for(const file of readdirSync(dir).filter(f=>f.endsWith(".mjs")))
  for(const [,role,env] of readFileSync(new URL(file,dir),"utf8").matchAll(/\b([A-Z][A-Z_]+)(?::|\.databaseUrlEnv===)\s*"([A-Z0-9_]+_DATABASE_URL)"/g))
   (names.get(role)??names.set(role,new Map()).get(role)).set(env,file);
 assert.ok(names.has("FRAGMENT_READER")&&names.has("DAY_READER"));
 for(const [role,found] of names)assert.equal(found.size,1,role+" "+JSON.stringify([...found]));
});
