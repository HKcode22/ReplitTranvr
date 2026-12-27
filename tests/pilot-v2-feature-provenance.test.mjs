import test from 'node:test';
import assert from 'node:assert/strict';
import {auditActualV2,provenanceGroup} from '../scripts/audit-pilot-v2-feature-provenance.mjs';
test('actual peer v2 feature schemas are inspected across nine independently packed heads',()=>{
 const a=auditActualV2();
 assert.equal(a.rows.length,9);
 assert.equal(a.modelReleaseAllowed,false);
 assert.equal(a.customerReady,false);
 assert.equal(a.hasGenuineNinetyMinuteModel,false);
 assert.deepEqual([...new Set(a.rows.map(x=>x.horizonHours))],[2,6,24]);
 assert.deepEqual([...new Set(a.rows.map(x=>x.target))],['dot','cancel','material']);
 assert.ok(a.rows.every(x=>x.featureCount>10&&!x.customerReady&&
   !x.modelFeatureSourceReceiptsInspected));
});
test('aircraft/FAA/NWS/TAF/recency feature groups require source provenance',()=>{
 assert.equal(provenanceGroup('z_o_gs'),'FAA_ISSUED_ADVISORY_NEEDS_RECEIPT');
 assert.equal(provenanceGroup('z_d_nws_wind'),'NWS_SPC_ISSUED_SOURCE_NEEDS_RECEIPT');
 assert.equal(provenanceGroup('z_d_spc'),'NWS_SPC_ISSUED_SOURCE_NEEDS_RECEIPT');
 assert.equal(provenanceGroup('z_prev_last_arrdelay'),'AIRCRAFT_ASSIGNMENT_AND_PREV_LEG_NEEDS_ASOF');
 assert.equal(provenanceGroup('wxfo_cat'),'TAF_ISSUANCE_VALIDITY_AND_RECEIPT');
 assert.equal(provenanceGroup('z_org_d1_canc'),'PAST_OUTCOME_SOURCE_NEEDS_PUBLICATION_CUTOFF');
 assert.equal(provenanceGroup('h_origin_hour_deps'),'SCHEDULE_SNAPSHOT_OR_TRAIN_HISTORY_PROXY');
 assert.equal(provenanceGroup('enc_route'),'STATIC_SCHEDULE_NEEDS_ISSUED_VERSION');
 assert.equal(provenanceGroup('z_in_o_gdp'),'FAA_INBOUND_ORIGIN_ISSUED_ADVISORY_NEEDS_RECEIPT');
 assert.equal(provenanceGroup('z_in_o_nws_winter'),'NWS_SPC_INBOUND_ORIGIN_ISSUED_SOURCE_NEEDS_RECEIPT');
 assert.equal(provenanceGroup('z_in_left'),'INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF');
 assert.equal(provenanceGroup('z_in_depdelay'),'INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF');
 assert.equal(provenanceGroup('future_outcome_foo'),'UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER');
});
test('24h peer head lacks per-leg final-tail feature but forecast and source gates remain unresolved',()=>{
 const r=auditActualV2().rows.filter(x=>x.horizonHours===24);
 assert.equal(r.length,3);
 assert.ok(r.every(x=>!x.modelFeatureSourceReceiptsInspected&&!x.commercialUseAuthorized));
});
