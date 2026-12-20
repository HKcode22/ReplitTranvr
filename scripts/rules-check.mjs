#!/usr/bin/env node
// Offline rebooking rules check from a JSON file: { asOf?, trip: {id, flights}, check }.
//   node scripts/rules-check.mjs examples/rules-check-synthetic.json [--json]
// Prints each option's answer. Reads only the file given; writes nothing; no network.
import {readFileSync} from 'node:fs';
import {rulesCheck,ENGINE_VERSION} from '../server/booking/rules-engine.mjs';
const file=process.argv[2];
if(!file){console.error('Usage: node scripts/rules-check.mjs <check.json> [--json]');process.exit(2);}
const input=JSON.parse(readFileSync(file,'utf8'));
const out=rulesCheck(input.trip,input.check,input.asOf||new Date().toISOString());
if(!out.ok){console.error('Check refused:\n- '+out.errors.join('\n- '));process.exit(1);}
const r=out.result;
if(process.argv.includes('--json')){const {log:_l,...rest}=r;console.log(JSON.stringify({status:out.status,engineVersion:ENGINE_VERSION,result:rest},null,2));process.exit(0);}
const money=n=>n===null||n===undefined?'unknown':'$'+Math.round(n);
console.log(`Travnr rules check (engine ${ENGINE_VERSION}). ${out.status}: the agent confirms every answer in the GDS.`);
if(!r.inScope)console.log('Out of scope: '+r.scopeReason);
if(r.handoff)console.log('Who acts now: '+r.handoff.route+'. '+r.handoff.reason);
console.log('DOT refund right: '+r.federal.refundRight+'.');
for(const w of r.warnings)console.log('Note: '+w);
for(const o of r.options){
 console.log(`\n${o.optionId}: ${o.verdict}. ${o.headline}`);
 console.log(`  Cost to client ${money(o.money.costToCompanyUsd)}${o.money.isEstimate?' (estimate)':''}; who pays: ${o.whoPays}; confidence: ${o.confidence}${o.approver?'; approval: '+o.approver:''}`);
 for(const f of o.policyFlags)console.log('  Flag: '+f.message);
 for(const c of o.agentChecks.slice(0,6))console.log('  Check: '+c);
 for(const l of o.pnrNotes)console.log('  PNR '+l);
}
console.log('\nTasks:');for(const t of r.tasks)console.log(`  [${t.priority}] ${t.text}`);
