import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,symlinkSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readScheduleCaptureInput,MAX_SCHEDULE_CAPTURE_BYTES} from '../scripts/read-schedule-capture-input.mjs';
function withDir(run){const dir=mkdtempSync(join(tmpdir(),'pilot-schedule-input-'));try{run(dir)}finally{rmSync(dir,{recursive:true,force:true})}}
test('regular JSON and exact byte limit are accepted',()=>withDir(dir=>{
 const p=join(dir,'schedule.json');const body='{"flight":{}}';
 writeFileSync(p,body.padEnd(MAX_SCHEDULE_CAPTURE_BYTES,' '));
 assert.deepEqual(readScheduleCaptureInput(p),{flight:{}});
}));
test('oversized, invalid UTF-8 and malformed JSON are rejected',()=>withDir(dir=>{
 const p=join(dir,'input');
 writeFileSync(p,' '.repeat(MAX_SCHEDULE_CAPTURE_BYTES+1));
 assert.throws(()=>readScheduleCaptureInput(p),/oversized/);
 writeFileSync(p,Buffer.from([34,255,34]));
 assert.throws(()=>readScheduleCaptureInput(p),/UTF-8 JSON/);
 writeFileSync(p,'{');assert.throws(()=>readScheduleCaptureInput(p),/UTF-8 JSON/);
}));
test('symlinks, directories and named pipes cannot supply schedule bytes',()=>withDir(dir=>{
 const p=join(dir,'input'),link=join(dir,'link'),fifo=join(dir,'fifo');
 writeFileSync(p,'{}');symlinkSync(p,link);
 assert.throws(()=>readScheduleCaptureInput(link));
 assert.throws(()=>readScheduleCaptureInput(dir),/nonregular/);
 execFileSync('mkfifo',[fifo]);
 // Run a child with a timeout so a future blocking-open regression fails promptly.
 const moduleUrl=new URL('../scripts/read-schedule-capture-input.mjs',import.meta.url).href;
 const source=`import {readScheduleCaptureInput} from ${JSON.stringify(moduleUrl)}; import assert from 'node:assert/strict'; assert.throws(()=>readScheduleCaptureInput(process.argv[1]),/nonregular/);`;
 execFileSync(process.execPath,['--input-type=module','-e',source,fifo],{timeout:3000});
}));
test('actual prospective journal writer refuses a named pipe without hanging',()=>withDir(dir=>{
 const fifo=join(dir,'fifo');
 execFileSync('mkfifo',[fifo]); 
 const moduleUrl=new URL('../server/ml/prospective-observation.mjs',import.meta.url).href;
 const source=`import {prospectiveObservation,appendProspectiveObservation} from ${JSON.stringify(moduleUrl)}; import assert from 'node:assert/strict'; const r=prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind:'SYNTHETIC_EXAMPLE',flight:{operatingCarrier:'ZZ',flightNumber:'9999',origin:'STL',dest:'BOS',scheduledDepartureUtc:'2026-12-20T06:00:00Z'}},new Date('2026-12-20T00:00:00Z')); assert.throws(()=>appendProspectiveObservation(r,{file:process.argv[1]}));`;
 execFileSync(process.execPath,['--input-type=module','-e',source,fifo],{timeout:3000});
}));
