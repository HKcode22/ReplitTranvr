#!/usr/bin/env node
// Read-only inventory of the exact checkout where this command runs. No database access.
import {existsSync,statSync,readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
const root=resolve(process.cwd());
const fn=(p)=>join(root,p);
const size=(p)=>existsSync(fn(p))?statSync(fn(p)).size:null;
const manifestPath=fn('pilot-artifacts/manifest.json'), sourcePath=fn('pilot-data/download-manifest.json');
console.log('TRAVNR_PILOT_CHECKOUT='+root);
console.log('RAW_BTS_DIRECTORY='+fn('pilot-data'));
console.log('MODEL_DIRECTORY='+fn('pilot-artifacts'));
console.log('DATA_DIRECTORY_EXISTS='+existsSync(fn('pilot-data')));
if(existsSync(sourcePath)){
 const m=JSON.parse(readFileSync(sourcePath,'utf8'));
 console.log('OFFICIAL_SOURCE_MANIFEST='+sourcePath+' MONTHS='+m.sources.length);
 console.log('MONTHS='+m.sources.map(x=>x.month).join(', '));
 for(const x of m.sources)console.log('CSV '+x.month+' bytes='+x.csv_size_bytes+' sha256='+x.csv_sha256);
}else console.log('NO_LOCAL_SOURCE_MANIFEST (CI may have downloaded data on its own ephemeral runner)');
if(existsSync(fn('pilot-data'))){
 const names=readdirSync(fn('pilot-data')).filter(n=>n.endsWith('.csv')).sort();
 console.log('LOCAL_CSV_FILES='+names.length);
 for(const name of names)console.log('  '+name+' '+size('pilot-data/'+name)+' bytes');
}
if(existsSync(manifestPath)){
 const m=JSON.parse(readFileSync(manifestPath,'utf8'));
 console.log('MODEL_MANIFEST='+manifestPath);
 console.log('SOURCE_FILES='+m.sources?.map(x=>x.filename+':'+x.sha256).join(','));
 console.log('MODEL_GIT_SHA='+(m.modelCodeSha||'not tagged'));
 console.log('SPLIT='+JSON.stringify(m.boundaries));
 console.log('VALIDATION='+JSON.stringify(m.metrics?.validation));
 console.log('TEST_SEALED='+m.sealedTest);
}else console.log('NO_LOCAL_MODEL_MANIFEST (download from GitHub Actions or train locally)');
if(existsSync(fn('pilot-artifacts/model.json'))){
 const p=fn('pilot-artifacts/model.json');
 const sha=createHash('sha256').update(readFileSync(p)).digest('hex');
 console.log('TRAINED_WEIGHTS='+p+' size='+statSync(p).size+' sha256='+sha);
}else console.log('NO_LOCAL_WEIGHTS');
console.log('POSTGRESQL=NOT_USED_BY_PILOT (DATABASE_URL may belong to separate UV022 application; no read performed)');
