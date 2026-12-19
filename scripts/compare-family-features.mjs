#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {compareFamilyFeatureReports} from '../server/ml/feature-ablation.mjs';
const files=process.argv.slice(2);
if(files.length!==2)throw Error('Usage: node scripts/compare-family-features.mjs BASELINE_FAMILY_REPORT INTERACTION_FAMILY_REPORT');
const read=p=>{
 const bytes=readFileSync(p);
 if(bytes.length>1024*1024)throw Error('Source-bound research report too large');
 return JSON.parse(bytes);
};
try{console.log(JSON.stringify(compareFamilyFeatureReports(...files.map(read)),null,2));}
catch(e){console.error(e.message);process.exitCode=1;}
