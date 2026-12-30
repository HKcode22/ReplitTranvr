import test from "node:test";
import assert from "node:assert/strict";
import {coverageGroups,storeCoverage} from "../scripts/uv022-coverage.mjs";

const rows=[{airport:"KJFK",carrier:"DAL",destination:"KLAX",seen:3,enrolled:2,kept:1},
 {airport:"KJFK",carrier:"DAL",destination:"unknown",seen:1,enrolled:0,kept:0}];
const writer=({table=true,expiry="2028-01-01"})=>{
 const inserts=[];
 return {inserts,query:async(sql,args)=>{
  if(sql.includes("to_regclass"))return {rows:[{x:table}]};
  if(sql.startsWith("INSERT")){inserts.push(args);return {rowCount:1}}
  if(sql.startsWith("SELECT"))return {rows:[{x:expiry}]};
  return {rowCount:0};
 }};
};

test("counts are kept one dimension at a time, never a whole route with its airline",()=>{
 const g=coverageGroups(rows);
 assert.deepEqual(g.find(x=>x.kind==="AIRLINE"),{airport:"KJFK",kind:"AIRLINE",code:"DAL",seen:4,enrolled:2,kept:1});
 assert.equal(g.length,4);
});

test("stored with an expiry, and nothing without one or without the table",async()=>{
 const db=writer({});
 assert.deepEqual(await storeCoverage(db,coverageGroups(rows),"2027-01-06"),{status:"UV022_COVERAGE_STORED",stored:4});
 assert.equal(db.inserts[0][7],"2028-01-01");
 assert.equal((await storeCoverage(writer({table:false}),[],"2027-01-06")).status,"UV022_COVERAGE_TABLE_MISSING");
 assert.equal((await storeCoverage(writer({expiry:null}),coverageGroups(rows),"2027-01-06")).status,"UV022_COVERAGE_NO_RECORD_YET");
});
