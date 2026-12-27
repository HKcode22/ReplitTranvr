#!/usr/bin/env node
// Read-only source-group coverage inventory of the peer's exact packaged v2
// model FEATURE SCHEMA. This does not claim sample-level non-null rates,
// real-world issue-time proof or production/source rights.
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const read=(path)=>{
 const p=existsSync(path+'.gz')?path+'.gz':path;
 const bytes=readFileSync(p);
 return JSON.parse((p.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8'));
};
export function provenanceGroup(name){
 if(typeof name!=='string'||!/^[a-z][a-z0-9_]*$/.test(name))
   throw Error('Invalid source feature name');
 // v3 inbound-plane predecessor FAA/NWS/aircraft facts MUST retain the
 // provenance of the nested source, never inherit the final BTS operated tail.
 if(/^z_in_o_(?:gs|gdp|dly|prog24|plan)(?:_|$)/.test(name))
   return 'FAA_INBOUND_ORIGIN_ISSUED_ADVISORY_NEEDS_RECEIPT';
 if(/^z_in_o_(?:spc|nws)(?:_|$)/.test(name))
   return 'NWS_SPC_INBOUND_ORIGIN_ISSUED_SOURCE_NEEDS_RECEIPT';
 if(/^z_in_(?:turn|left|depdelay|overdue|late_vs_turn)$/.test(name))
   return 'INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF';
 if(/^z_(?:o|d)_(?:gs|gdp|dly|prog24|plan)(?:_|$)|^z_nas_prog3h$/.test(name))
   return 'FAA_ISSUED_ADVISORY_NEEDS_RECEIPT';
 if(/^z_(?:o|d)_(?:spc|nws)_/.test(name)||/^z_(?:o|d)_spc$/.test(name))
   return 'NWS_SPC_ISSUED_SOURCE_NEEDS_RECEIPT';
 if(/^wxf(?:o|d)_/.test(name))return 'TAF_ISSUANCE_VALIDITY_AND_RECEIPT';
 if(/^wx(?:o|d)_/.test(name))return 'METAR_OBSERVATION_RECEIPT';
 if(/^z_(?:tail|prev|legs_today|seats|age|eng|mfr|model|type60)/.test(name)||
   ['log_inbound_est','inbound_bucket','slack_bucket','log_chain_delay','chain_canc'].includes(name))
   return 'AIRCRAFT_ASSIGNMENT_AND_PREV_LEG_NEEDS_ASOF';
 if(/^z_ftyp_/.test(name))return 'TRAIN_ONLY_HISTORICAL_FLEET_PROXY';
 if(/^z_(?:car|org|dst|orgcar)_(?:d1|d3)_/.test(name)||
   /^z_(?:pad|org_taxiout30)/.test(name)||/^recent_/.test(name))
   return 'PAST_OUTCOME_SOURCE_NEEDS_PUBLICATION_CUTOFF';
 if(/^(?:[od](?:_today|_hour|_arr_today|_arr_hour)|oc_today|x_up_today|x_up_hour)_/.test(name)||
   /^x_(?:o_canc_today|oc_canc_today|d_canc_today)/.test(name))
   return 'SAME_DAY_OPERATOR_EVENTS_NEED_RECEIPTS';
 if(/^z_(?:org_hour_vs_typ|dst_arrhour_vs_typ|org_day_vs_typ|car_day_vs_typ)/.test(name)||
   /^h_(?:origin|carrier_origin|route|days_to_holiday)/.test(name)||
   /^x_(?:origin_bank|dest_arr_bank|origin_daily_deps)/.test(name))
   return 'SCHEDULE_SNAPSHOT_OR_TRAIN_HISTORY_PROXY';
 if(/^enc_/.test(name)||['hour','month','dow','dep_min','log_distance'].includes(name))
   return 'STATIC_SCHEDULE_NEEDS_ISSUED_VERSION';
 return 'UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER';
}
export function auditCombinedV2FeatureProvenance(root){
 const dir=resolve(root);
 const manifest=read(join(dir,'manifest.json'));
 if(manifest.version!=='travnr-combined-v2'||!Array.isArray(manifest.horizons)||
    manifest.horizons.map(h=>h.hours).join(',')!=='2,6,24')
   throw Error('Unsupported teammate model bundle or horizon');
 const rows=[];
 for(const hz of manifest.horizons){
   for(const target of ['dot','cancel','material']){
     const components=hz.heads?.[target];
     if(!Array.isArray(components)||components.length!==1)
       throw Error('Expected one independently trained v2 head');
     const part=components[0];
     if(!/^[a-z0-9_-]+(?:\.meta\.json)$/.test(part.meta))
       throw Error('Unsafe peer metadata path');
     const meta=read(join(dir,part.meta));
     if(!Array.isArray(meta.features)||meta.features.length<10||
       new Set(meta.features).size!==meta.features.length)
       throw Error('Peer feature list invalid or duplicated');
     const groups={};let unknown=[];
     for(const name of meta.features){
       const group=provenanceGroup(name);
       groups[group]=(groups[group]||0)+1;
       if(group==='UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER')unknown.push(name);
     }
     rows.push({horizonHours:hz.hours,target,featureCount:meta.features.length,
       groupCounts:groups,unclassifiedFeatureNames:unknown,
       modelFeatureSourceReceiptsInspected:false,
       featurePopulationNonNullRatesMeasured:false,
       historicalFinalTailKnownBeforeCutoff:false,
       customerReady:false,commercialUseAuthorized:false});
   }
 }
 return {schema:'travnr-pilot-combined-v2-feature-provenance-inventory-v1',
    status:'SCHEMA_ONLY_SOURCE_GAP_DIAGNOSTIC_NOT_ASOF_VALIDATION',
    sourceModel:'travnr-combined-v2',rows,
    hasGenuineNinetyMinuteModel:false,
    originalIssueReceivedDurableClocksNotInPackagedMetadata:true,
    sourceRightsNotEstablished:true,modelReleaseAllowed:false,
    customerReady:false};
}
export function auditActualV2(){
 const root=resolve(fileURLToPath(new URL('../models/combined/v2/',import.meta.url)));
 return auditCombinedV2FeatureProvenance(root);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(auditActualV2(),null,2));
