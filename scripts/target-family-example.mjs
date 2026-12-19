#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {reconcileResearchTargets} from '../server/ml/target-family-contract.mjs';
const file=process.argv[2];
if(!file||process.argv.length!==3)throw Error('Usage: node scripts/target-family-example.mjs RESEARCH_JSON');
const data=JSON.parse(readFileSync(file,'utf8'));
if(data.schema!=='travnr-synthetic-target-family-v1'||data.synthetic!==true)
 throw Error('Only explicitly synthetic examples are supported by this CLI');
console.log(JSON.stringify(reconcileResearchTargets(data.predictions),null,2));
