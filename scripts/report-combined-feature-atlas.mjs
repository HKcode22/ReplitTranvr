#!/usr/bin/env node
// Read all 18 ORIGINAL team v2/v3 LightGBM metadata heads; explain exact column
// membership in a learner-friendly, aggregate-only report. Never fetch labels,
// flight identities, traveler records, provider data or original train matrices.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {provenanceGroup} from './audit-pilot-v2-feature-provenance.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=(ok,why)=>{if(!ok)throw Error('PILOT_FEATURE_ATLAS: '+why);};
const versions=['v2','v3'],targets=['cancel','material','dot'],horizons=[2,6,24];
const human={
 STATIC_SCHEDULE_NEEDS_ISSUED_VERSION:'Flight schedule, airline, route, date or distance; archived BTS schedule can be a revised final version',
 PAST_OUTCOME_SOURCE_NEEDS_PUBLICATION_CUTOFF:'Prior-flight performance/aggregated past outcomes; only previously published labels belong in a prediction',
 SAME_DAY_OPERATOR_EVENTS_NEED_RECEIPTS:'Other flights or airport activity observed today; dynamic, needs prior observations',
 AIRCRAFT_ASSIGNMENT_AND_PREV_LEG_NEEDS_ASOF:'Aircraft identity/previous-leg/rotation; final BTS tail alone cannot prove predeparture assignment',
 INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF:'Incoming assigned aircraft previous-flight schedule/status at the prediction cutoff',
 FAA_ISSUED_ADVISORY_NEEDS_RECEIPT:'FAA ATCSCC operational advisory for origin/destination',
 FAA_INBOUND_ORIGIN_ISSUED_ADVISORY_NEEDS_RECEIPT:'FAA ATCSCC operational advisory for preceding aircraft leg origin',
 NWS_SPC_ISSUED_SOURCE_NEEDS_RECEIPT:'NWS/SPC weather warning or storm outlook',
 NWS_SPC_INBOUND_ORIGIN_ISSUED_SOURCE_NEEDS_RECEIPT:'NWS/SPC alert for preceding aircraft leg origin',
 TAF_ISSUANCE_VALIDITY_AND_RECEIPT:'Issued aerodrome forecast (TAF), including weather category and hazards',
 METAR_OBSERVATION_RECEIPT:'Observed aerodrome report (METAR), only when reported before prediction',
 TRAIN_ONLY_HISTORICAL_FLEET_PROXY:'Historical fleet tendency; training data alone does not authenticate the aircraft assigned today',
 SCHEDULE_SNAPSHOT_OR_TRAIN_HISTORY_PROXY:'Published schedule, schedule-derived pressure or historical lookup',
 UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER:'Not mapped to a trustworthy origin by current pattern catalogue; investigate source builder before live use'
};
export function featureMeaning(name,group){
 const special={
  'z_in_turn':'Minutes between inbound scheduled arrival and current scheduled departure',
  'z_in_left':'Whether the inbound aircraft had actually departed by cutoff (1 yes, 0 no)',
  'z_in_depdelay':'Incoming leg departure delay only if it had already departed by cutoff',
  'z_in_overdue':'Minutes overdue for an inbound leg not yet departed by cutoff',
  'z_in_late_vs_turn':'Best-known inbound delay or overdue minus scheduled turnaround minutes',
  'enc_carrier':'Train-derived target-encoded carrier category, not a carrier ID probability',
  'enc_origin':'Train-derived target-encoded origin category',
  'enc_dest':'Train-derived target-encoded destination category',
  'enc_route':'Train-derived target-encoded origin–destination category',
  'enc_flight':'Train-derived target-encoded flight-number category',
  'recent_rate':'Train/source-based smoothed disruption frequency for flight history',
  'recent_log_n':'Log(1 + number of qualifying prior observed flight histories)',
  'hour':'Scheduled departure hour (origin local clock)',
  'dow':'Scheduled departure day of week',
  'month':'Month of scheduled flight',
  'log_distance':'Log(1 + published scheduled route distance)',
  'dep_min':'Scheduled local departure minutes after midnight'
 };
 if(special[name])return special[name];
 if(/^z_in_o_/.test(name))return 'Predecessor origin operational/weather indicator; original receipt and operating-tail pairing needed';
 if(/^z_[od]_(gs|gdp|dly|prog24|plan)/.test(name))return 'Origin/destination FAA ATCSCC operational status/pressure proxy; confirm original advice timing';
 if(/^z_[od]_(nws|spc)/.test(name))return 'Origin/destination NWS or SPC severe-weather state';
 if(/^wxf/.test(name))return 'Forecast weather field from issued TAF product';
 if(/^wx/.test(name))return 'Observed aviation weather field from METAR';
 if(/_rate$/.test(name))return 'Smoothed historical/operational fraction, not a target label';
 if(/_log_n$/.test(name))return 'Logarithm of the qualifying record count';
 return human[group]||'Not yet explained by source/feature metadata';
}
function load(p){
 const actual=existsSync(p+'.gz')?p+'.gz':p;
 const bytes=readFileSync(actual);
 return {parsed:JSON.parse((actual.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8')),
         originalSha256:sha(bytes)};
}
export function buildFeatureAtlas({modelsDir=join(root,'models/combined')}={}){
 const rows=[],lookup=new Map(),modelDigests={};
 for(const version of versions){
  const dir=join(modelsDir,version),manifestFile=join(dir,'manifest.json');
  const manifest=load(manifestFile);
  fail(manifest.parsed.version==='travnr-combined-'+version,'Wrong model version '+version);
  fail(Array.isArray(manifest.parsed.horizons),'Expected exact model horizon list');
  modelDigests[version]={manifestSha256:manifest.originalSha256,metadataShas:{}};
  for(const h of horizons){
   const spec=manifest.parsed.horizons.find(x=>x.hours===h);
   fail(!!spec,'Missing horizon '+h+' '+version);
   for(const target of targets){
    const parts=spec.heads?.[target];
    fail(Array.isArray(parts)&&parts.length===1&&parts[0].kind==='lgbm','Missing or mismatched head '+version+h+target);
    const f=parts[0].meta;
    fail(/^[a-z0-9_-]+\.meta\.json$/.test(f),'Unsafe metadata filename');
    const m=load(join(dir,f));
    const cols=m.parsed.features;
    fail(Array.isArray(cols)&&cols.length>=10&&
         cols.every(x=>typeof x==='string'&&/^[a-z][a-z0-9_]*$/.test(x))&&
         new Set(cols).size===cols.length,'Invalid actual model column list');
    modelDigests[version].metadataShas[h+'h_'+target]=m.originalSha256;
    const groups={};
    for(const name of cols){
     const group=provenanceGroup(name);
     groups[group]=(groups[group]??0)+1;
     if(!lookup.has(name))lookup.set(name,{name,group,meaning:featureMeaning(name,group),usedBy:[]});
     const entry=lookup.get(name);
     fail(entry.group===group,'Inconsistent source group');
     entry.usedBy.push(version+'-'+h+'h-'+target);
    }
    rows.push({version,horizonHours:h,target,featureColumnCount:cols.length,
      featureNames:cols,sourceGroupCounts:groups,metadataSha256:m.originalSha256});
   }
  }
 }
 const baseHeads=rows.filter(x=>x.version==='v2');
 const comparisons=[];
 for(const row of rows.filter(x=>x.version==='v3')){
  const old=baseHeads.find(x=>x.horizonHours===row.horizonHours&&x.target===row.target);
  const prev=new Set(old.featureNames),now=new Set(row.featureNames);
  comparisons.push({horizonHours:row.horizonHours,target:row.target,
    originalV2Columns:old.featureColumnCount,teammateV3Columns:row.featureColumnCount,
    addedNames:row.featureNames.filter(x=>!prev.has(x)),
    removedNames:old.featureNames.filter(x=>!now.has(x)),
    sameColumnOrderAsV2:JSON.stringify(old.featureNames)===JSON.stringify(row.featureNames)});
 }
 return {schema:'travnr-pilot-actual-team-model-feature-atlas-v1',
    status:'EXACT_SAVED_MODEL_METADATA_COLUMNS_NOT_TRAINING_ROW_MATRIX',
    readFrom:'models/combined/v2 and v3 (18 actual saved head metadata files)',
    models:modelDigests,
    heads:rows.map(({featureNames,...x})=>x),
    comparisons,
    fields:[...lookup.values()].sort((a,b)=>a.name.localeCompare(b.name)),
    totalDistinctFieldNames:lookup.size,
    originalTrainingRowsRecovered:false,
    historicalPerFeatureNonMissingRatesMeasured:false,
    actualOriginalAirlineSourceReceiptsVerified:false,
    customerReady:false,combinedModelRetrained:false,
    noOriginalFlightOrPrivateDataExported:true};
}
const clean=s=>String(s).replace(/\|/g,'\\|').replace(/[\r\n]/g,' ');
export function atlasMarkdown(a){
 fail(a?.schema==='travnr-pilot-actual-team-model-feature-atlas-v1','Wrong atlas schema');
 let lines=[
 '# Travnr pilot — actual combined v2 + v3 model feature atlas',
 '',
 '**Generated from the saved 18 original LightGBM metadata files, not invented column names.**',
 'This atlas lists the **input columns**, not the count of source flight records, the time it took to fit models, or proof that dynamic sources were received before real flight cutoffs.',
 '',
 '## Read this before inspecting feature names',
 '',
 '- **A row/flight** is one training example. **A feature/column** is one number fed into a trained LightGBM tree. A model with 160 features is not trained on 160 flights.',
 '- Three targets are distinct: cancellation (`cancel`), cancellation or departure delay ≥60 minutes (`material`), and arrival delay ≥15 minutes or cancellation or diversion (`dot`).',
 '- Three existing fitted time horizons: 2h, 6h, 24h. **No independent 90-minute head** is in these bundles.',
 '- v2 and v3 are **preserved separate research models**. v3 adds incoming aircraft fields at 2h/6h, while its 24h head reuses v2.',
 '- The saved original models are not necessarily source-qualified live forecasts. This export does **not** train or release a model.',
 '',
 '## Exact feature-column count by archived head',
 '',
 '| Saved bundle | Horizon | Head/outcome | Columns |',
 '|---|---:|---|---:|',
 ...a.heads.map(h=>`| ${h.version} | ${h.horizonHours}h | ${h.target} | ${h.featureColumnCount} |`),
 '',
 '## Changes in v3 relative to v2 (same target and horizon)',
 '',
 '| Horizon | Head | Added columns | Removed columns | Added exact names |',
 '|---|---|---:|---:|---|',
 ...a.comparisons.map(x=>`| ${x.horizonHours}h | ${x.target} | ${x.addedNames.length} | ${x.removedNames.length} | ${x.addedNames.map(k=>'\`'+k+'\`').join(', ')||'none'} |`),
 '',
 '## Plain-language source families',
 '',
 '| Family shown below | What it means |',
 '|---|---|',
 ...Object.entries(human).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>`| \`${k}\` | ${clean(v)} |`),
 '',
 '## Every distinct actual saved feature name and its usage',
 '',
 'Each usage cell gives **version-horizon-outcome** (e.g. `v3-2h-cancel`). This is the actual saved metadata membership, not a prediction-time source availability claim.',
 '',
 '| Exact feature name | Plain English meaning / limitation | Source family | Heads using it |',
 '|---|---|---|---|',
 ...a.fields.map(x=>`| \`${x.name}\` | ${clean(x.meaning)} | \`${x.group}\` | ${x.usedBy.map(k=>'\`'+k+'\`').join(', ')} |`),
 '',
 '## What this report cannot know',
 '',
 'The original 2026 training row counts for each head, the original machine fitting seconds, per-feature nonmissing population rates and authentic predeparture receipts **are not stored in these metadata files**. The 3,000,000/2,000,000 row numbers in original trainer queues are **caps**, not measured actual row counts. Model presence and 40 archived score-parity examples prove software reproducibility of saved scores, not live calibrated accuracy. Do not compare DOT top-decile precision with material or cancellation accuracy.',
 '',
 '**Next useful empirical step:** pair the full seven-day actual BTS×FAA×IEM weather feature coverage card with this schema; then build a properly labelled, chronologically separated cohort and compare held-out LightGBM models on matched flights and target-specific Brier/PR-AUC/top-decile recall.',
 '',
 'Sources: [v3 inputs](../research/model-showdown/round2/V3_INPUTS.md), [v2 inputs](../research/model-showdown/round2/V2_INPUTS.md), [model scorer](../server/ml/combined/combined-model.mjs), [scientific standard](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md).',
 ''
 ];
 return lines.join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 fail(args.length===4&&args[0]==='--out-md'&&args[2]==='--out-json','Usage: --out-md reports/X.md --out-json reports/X.json');
 for(const p of [args[1],args[3]])fail(/^[a-zA-Z0-9/_-]+\.(?:md|json)$/.test(p)&&!p.includes('..')&&!p.startsWith('/'),
 'Output must be a new relative private runner path');
 const a=buildFeatureAtlas();
 for(const [f,data] of [[args[1],atlasMarkdown(a)],[args[3],JSON.stringify(a,null,2)+'\n']]){
  const dest=join(root,f);mkdirSync(dirname(dest),{recursive:true});
  writeFileSync(dest,data,{flag:'wx',mode:0o600});
 }
 console.log('PILOT_SAVED_MODEL_V2_V3_ACTUAL_COLUMN_ATLAS',JSON.stringify({
   heads:a.heads.length,distinctColumns:a.totalDistinctFieldNames,
   addedInboundByHorizon:a.comparisons.filter(x=>x.target==='material').map(x=>({
     horizonHours:x.horizonHours,added:x.addedNames.length})),
   trainingRowsMeasured:false,originalSourceReceiptProven:false,customerReady:false
 }));
}
