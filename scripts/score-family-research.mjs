#!/usr/bin/env node
// Development-only scoring of separately trained official BTS research weights.
// There is no web route, booking feed, token, database, alert, or promotion.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {normalizeFlight} from '../server/ml/model.mjs';
import {scoreFamilyResearch,FAMILY_SCHEMA} from '../server/ml/family-training.mjs';
const allowed=['FlightDate','Reporting_Airline','Flight_Number_Reporting_Airline',
 'Origin','Dest','CRSDepTime','Distance'];
export function scoreBundle(modelBytes,summaryBytes,flightBytes){
 if(modelBytes.length>16*1024*1024||summaryBytes.length>128*1024||flightBytes.length>8192)
  throw Error('Bounded research input exceeded');
 const m=JSON.parse(modelBytes),summary=JSON.parse(summaryBytes),raw=JSON.parse(flightBytes);
 const hash=createHash('sha256').update(modelBytes).digest('hex');
 if(summary?.modelSha256!==hash||summary.status!=='REAL_BTS_SAMPLED_MODEL_TRAINED_DEVELOPMENT_ONLY')
  throw Error('Unmatched local research artifact and provenance summary');
 if(m.schema!==FAMILY_SCHEMA||m.status!=='HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED'||
    m.holdoutEvaluated!==false||m.customerReady!==false||
    m.asOfHorizonQualified!==false||summary.customerReady!==false||
    summary.holdoutEvaluated!==false||summary.liveForecast!==false)
  throw Error('Research model is not an approved historical-development bundle');
 if(raw===null||typeof raw!=='object'||Array.isArray(raw)||
    Object.keys(raw).some(x=>!allowed.includes(x))||
    !allowed.every(k=>Object.hasOwn(raw,k)))
  throw Error('Expected only the seven anonymous schedule fields; no PNR/outcome/PII');
 const row=normalizeFlight(raw);
 if(!row||row.tokens.length!==9)throw Error('Invalid anonymous schedule; refusing a score');
 const scored=scoreFamilyResearch(m,row.tokens);
 return {status:scored.status,trainedOn:'BOUNDED_REAL_BTS_DEVELOPMENT_ONLY',
  trainThrough:m.trainThrough,validationThrough:m.validationThrough,
  artifactSha256:hash,flightDate:raw.FlightDate,
  ...scored,
  customerReady:false,liveForecast:false,bookingFeedConnected:false,
  limitations:'Research artifact SHA checks local bundle consistency, not a signed vendor or production approval. No preissue source clock is proven.'};
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args.length!==3)throw Error('Usage: node scripts/score-family-research.mjs FAMILY_MODELS_JSON SUMMARY_JSON ANONYMOUS_SCHEDULE_JSON');
 try{console.log(JSON.stringify(scoreBundle(...args.map(p=>readFileSync(p))),null,2))}
 catch(e){console.error('FAMILY_RESEARCH_SCORE_REFUSED: '+e.message);process.exitCode=1}
}
