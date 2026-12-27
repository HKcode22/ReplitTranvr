#!/usr/bin/env python3
"""Independent fixed original NOAA six-hub public-source clock/freshness audit.

Only the verified aggregate from source CI #51281487249 is consumed. Never
re-fetches NOAA, exports raw weather, passenger data, source model weights,
historical flight score forecasts, or invented receiver/durable timestamps.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

SOURCE_SHA='f2558ef4766b1841498fccb78773306077aec90afacfcf12fc21e6d96bde5416'
STATIONS=('KATL','KORD','KDFW','KLAX','KDEN','KJFK')
METAR_THRESHOLDS=(10,15,30,60,180)
TAF_THRESHOLDS=(30,60,120,180,720)
CATEGORIES=('LIFR','IFR','MVFR','VFR','UNKNOWN')


def require(ok,message):
    if not ok:
        raise ValueError('PILOT_AWC_ORIGINAL_RECEIPT_AUDIT_REFUSED: '+message)


def finite_clock(n):
    return type(n) in (float,int) and math.isfinite(n) and n>0


def analyze(d):
    require(type(d) is dict and d.get('schema')==
       'travnr-public-awc-six-hub-original-current-issue-vs-receipt-v1',
       'Original AWC source report schema')
    require(d.get('status')=='CURRENT_PUBLIC_SOURCE_RECEIVED_FOR_SIX_HUBS' and
       d.get('sourceAccessAtThisCurrentProbe') is True and
       d.get('stationNamesOnly') is True and
       d.get('noPaidAPI') is True and d.get('customerReady') is False and
       d.get('modelPromotion') is False and
       d.get('historicalT2T6IssuedReceivedDurablyQualified') is False and
       d.get('airlineFlightAndTailAssignmentQualified') is False and
       d.get('commercialRightsAndPartnerConsentQualified') is False,
       'Cannot promote or trust incomplete original source scope')
    started,cutoff=d.get('startedAt'),d.get('receiverCutoff')
    require(finite_clock(started) and finite_clock(cutoff) and cutoff>=started,
            'Original receiver clock ordering')
    requests=d.get('originalPublicFetches')
    require(type(requests) is list and len(requests)==2 and
            {x.get('family') for x in requests}=={'METAR','TAF'},
            'Exactly two original independent NOAA public source requests')
    sources={x['family']:x for x in requests}
    for family,x in sources.items():
        a,b=x.get('startedAt'),x.get('receivedAt')
        require(finite_clock(a) and finite_clock(b) and
                started<=a<=b<=cutoff and x.get('httpCode')==200 and
                x.get('returnedArray') is True and
                type(x.get('returnedRows')) is int and
                x['returnedRows']>0,
                'Original '+family+' HTTP receipt/shape/count')
    require(sources['METAR']['receivedAt']<=sources['TAF']['startedAt'],
            'Original serial request ordering')
    coverage=d.get('coverage',{})
    rows=coverage.get('perStation')
    require(type(rows) is dict and set(rows)==set(STATIONS) and
            coverage.get('testedAirports')==6,
            'Original six-station grain and station set')
    result={}
    for station in STATIONS:
        x=rows[station]
        require(type(x) is dict and
            x.get('noAirlineAssignmentVerified') is True and
            x.get('noHistoricalReceiptEvidence') is True and
            x.get('metarConflict') is False and
            x.get('tafFutureOrAmbiguous') is False and
            x.get('metarObserved3h') is True and
            x.get('tafIssuedAndExplicitlyValidAtPlus2h') is True and
            x.get('tafIssuedAndExplicitlyValidAtPlus6h') is True and
            x.get('metarState') in CATEGORIES,
            'Original station source flags/qualifications: '+station)
        obs,issue=x.get('metarObservedAt'),x.get('tafIssueTime')
        metarReceipt=sources['METAR']['receivedAt']
        tafReceipt=sources['TAF']['receivedAt']
        require(finite_clock(obs) and finite_clock(issue) and
                obs<=metarReceipt and issue<=tafReceipt,
                'Source event time cannot exceed its own HTTP receipt: '+station)
        m=(metarReceipt-obs)/60000
        t=(tafReceipt-issue)/60000
        require(0<=m<=180 and 0<=t<=720,
                'Original source freshness exceeded existing pilot decoder bounds')
        result[station]={
            'metarCategory':x['metarState'],
            'metarObservationAgeMinutes':round(m,3),
            'tafIssueAgeMinutes':round(t,3),
            'tafValidAtHypotheticalReceiptPlus2h':True,
            'tafValidAtHypotheticalReceiptPlus6h':True,
            'actualFlightCutoffSourceQualified':False,
        }
    require(coverage.get('metarObserved3h')==6 and
            coverage.get('tafValidTPlus2h')==6 and
            coverage.get('tafValidTPlus6h')==6,
            'Original aggregate coverage reconciliation')
    def distribution(key,thresholds):
        ages=[result[station][key] for station in STATIONS]
        sorted_ages=sorted(ages)
        return {
            'minMinutes':min(ages),'medianMinutes':(sorted_ages[2]+sorted_ages[3])/2,
            'maxMinutes':max(ages),
            'countsWithinMinutes':{str(t):sum(x<=t for x in ages) for t in thresholds}
        }
    return {
        'schema':'travnr-public-noaa-six-hub-source-age-independent-aggregate-v1',
        'originalInputSha256':SOURCE_SHA,
        'sourceRun':51281487249,
        'originalReceiverCutoffMs':cutoff,
        'expectedGrain':'six_public_airport_stations_at_one_original_receiver_instant',
        'sourceReceiptsReconciled':True,
        'newProviderRequests':0,
        'sampleSizeAirports':6,
        'metar':distribution('metarObservationAgeMinutes',METAR_THRESHOLDS),
        'taf':distribution('tafIssueAgeMinutes',TAF_THRESHOLDS),
        'perStation':result,
        'longitudinalCoverageRateProven':False,
        'historicalActualFlightT2T6Proven':False,
        'originalDurableSourceCustodyProven':False,
        'commercialRightsProven':False,
        'newModelAccuracyProven':False,
        'customerReady':False,
    }


def markdown(a):
    lines=[
        '# Independently audited original six-hub NOAA source age — one receiver instant',
        '',
        '**One public source receipt, not a longitudinal coverage estimate or airline prediction.**',
        '',
        '| Airport | Current METAR category | METAR observation age (min) | TAF issuance age (min) | TAF nominal +2h/+6h valid |',
        '|---|---|---:|---:|---|'
    ]
    for station,x in a['perStation'].items():
        lines.append('| '+station+' | '+x['metarCategory']+' | '+
            str(x['metarObservationAgeMinutes'])+' | '+str(x['tafIssueAgeMinutes'])+' | yes / yes |')
    lines.extend(['',
        '## Source age counts (descriptive, not thresholds chosen for model deployment)',
        '',
        '| Source | Age <= 30 min | Age <= 60 min | Age <= 120 min | Age <= 180 min | Median minutes |',
        '|---|---:|---:|---:|---:|---:|'])
    for k in ('metar','taf'):
        x=a[k];counts=x['countsWithinMinutes']
        lines.append('| '+k.upper()+' | '+str(counts.get('30'))+'/6 | '+
            str(counts.get('60'))+'/6 | '+
            (str(counts.get('120')) if '120' in counts else 'not tested')+
            '/6 | '+str(counts['180'])+'/6 | '+str(x['medianMinutes'])+' |')
    lines.extend(['',
        'A TAF several hours old may still be a valid issued aviation forecast.',
        'Its issuance age is not evidence of inaccuracy, nor proof that the',
        'product was published or received at a flight-specific T-2/T-6 cutoff.',
        'This artifact contains only aggregate original public station receipt',
        'times, not raw provider content, original flight/tail data or travelers.',
        'All commercial-rights, historical-receiver, longitudinal coverage,',
        'new model lift and TravelPlex customer claims remain unverified.'])
    return '\n'.join(lines)+'\n'


def main():
    p=argparse.ArgumentParser()
    p.add_argument('input_json',type=Path)
    p.add_argument('new_output_dir',type=Path)
    a=p.parse_args()
    require(not a.new_output_dir.exists(),'Require fresh, immutable aggregate output folder')
    blob=a.input_json.read_bytes()
    require(hashlib.sha256(blob).hexdigest()==SOURCE_SHA,'Original artifact content SHA256')
    report=analyze(json.loads(blob))
    a.new_output_dir.mkdir(parents=True)
    (a.new_output_dir/'source-ages.json').write_text(
        json.dumps(report,indent=2,sort_keys=True,allow_nan=False)+'\n')
    (a.new_output_dir/'source-ages.md').write_text(markdown(report))
    print('PILOT_ACTUAL_ORIGINAL_SIX_HUB_NOAA_SOURCE_RECEIPTS_FRESHNESS_AUDITED',
          json.dumps({k:report[k]['countsWithinMinutes'] for k in ('metar','taf')},
                     sort_keys=True),flush=True)


if __name__=='__main__':
    main()
