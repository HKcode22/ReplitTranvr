// Verify registered research candidate evidence before using the experimental CLI.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {candidateProbability} from '../server/ml/portable-candidate.mjs';
import {normalizeFlight} from '../server/ml/model.mjs';
export function loadRegisteredCandidate(dir,release){
 const hashes=release?.hashes;
 if(!hashes||release.status!=='RESEARCH_ONLY_NOT_PROMOTED')throw Error('Unregistered candidate release');
 const data={};
 for(const name of ['candidate.json','candidate-parity.json','cohort.json','challenger-report.json']){
  const bytes=readFileSync(join(dir,name));
  if(createHash('sha256').update(bytes).digest('hex')!==hashes[name])throw Error('Candidate evidence hash mismatch: '+name);
  data[name]=JSON.parse(bytes);
 }
 const m=data['candidate.json'],c=data['cohort.json'],report=data['challenger-report.json'];
 if(m.sourceCodeSha!==release.sourceCodeSha||c.codeSha!==release.sourceCodeSha||m.schema!==release.candidateSchema||
 m.trainRows!==release.trainRows||c.trainRows!==release.trainRows||report.evaluation_rows!==release.comparisonRows||
 c.holdoutExported!==false||report.holdout_evaluated!==false||m.status!==release.status)throw Error('Candidate evidence contract mismatch');
 for(const x of data['candidate-parity.json']){
  const p=candidateProbability(m,x.tokens,{allowUnsupported:true}).probability;
  if(!Number.isFinite(x.expected)||Math.abs(p-x.expected)>1e-10)throw Error('Candidate parity mismatch');
 }
 return m;
}
const [run,dir,file]=process.argv.slice(2);
if(!run||!dir||!file)throw Error('Usage: node scripts/score-candidate.mjs RUN_ID ARTIFACT_DIR FLIGHT_JSON');
const reg=JSON.parse(readFileSync(new URL('../models/CANDIDATE_REGISTRY.json',import.meta.url),'utf8'));
const release=reg.releases.find(r=>String(r.runId)===run);
const m=loadRegisteredCandidate(dir,release);
const row=normalizeFlight(JSON.parse(readFileSync(file,'utf8')));
if(!row)throw Error('Invalid flight schedule');
const scored=candidateProbability(m,row.tokens);
console.log(JSON.stringify({runId:release.runId,target:release.target,...scored,customerReady:false,liveForecast:false,
 limitation:'Historical schedule-only, uncalibrated candidate. Not an approved alert or verified forecast.'},null,2));
