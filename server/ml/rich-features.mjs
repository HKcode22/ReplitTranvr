// Rich retrospective schedule candidates. Explicit allowlist, never spread a raw BTS row.
// None of these fields proves a frozen original schedule at a live issue horizon.
export const RICH_FIELDS=['scheduled_departure_minute','scheduled_arrival_minute','scheduled_elapsed_minutes','distance_miles','reporting_airline_id','origin_airport_id','destination_airport_id','origin_market_id','destination_market_id','origin_state','destination_state','reporting_service_number'];
function lookup(raw){return Object.fromEntries(Object.entries(raw).map(([k,v])=>[k.toLowerCase(),String(v??'').trim()]));}
function time(s){if(!/^\d{1,4}$/.test(s||''))return null;const v=Number(s),h=Math.floor(v/100),m=v%100;return h<24&&m<60?h*60+m:null;}
function numeric(s,min,max){if(!/^\d+(?:\.\d+)?$/.test(s||''))return null;const n=Number(s);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
function identifier(s){return /^\d{1,10}$/.test(s||'')?s:null;}
function state(s){return /^[A-Z]{2}$/.test(s||'')?s:null;}
export function richSchedule(raw){
 const r=lookup(raw);
 return {scheduled_departure_minute:time(r.crsdeptime),scheduled_arrival_minute:time(r.crsarrtime),
  scheduled_elapsed_minutes:numeric(r.crselapsedtime,1,1440),distance_miles:numeric(r.distance,1,15000),
  reporting_airline_id:identifier(r.dot_id_reporting_airline),origin_airport_id:identifier(r.originairportid),destination_airport_id:identifier(r.destairportid),
  origin_market_id:identifier(r.origincitymarketid),destination_market_id:identifier(r.destcitymarketid),
  origin_state:state(r.originstate),destination_state:state(r.deststate),reporting_service_number:identifier(r.flight_number_reporting_airline)};
}
const schedule=new Set(['year','quarter','month','dayofmonth','dayofweek','flightdate','reporting_airline','dot_id_reporting_airline','iata_code_reporting_airline','flight_number_reporting_airline','originairportid','originairportseqid','origincitymarketid','origin','origincityname','originstate','originstatefips','originstatename','originwac','destairportid','destairportseqid','destcitymarketid','dest','destcityname','deststate','deststatefips','deststatename','destwac','crsdeptime','deptimeblk','crsarrtime','arrtimeblk','crselapsedtime','distance','distancegroup']);
const outcomes=new Set(['cancelled','depdelay','depdel15','depdelayminutes','departuredelaygroups','arrdelay','arrdel15','arrdelayminutes','arrivaldelaygroups','diverted','cancellationcode','deptime','arrtime','taxiout','taxiin','wheelsoff','wheelson','actualelapsedtime','airtime','carrierdelay','weatherdelay','nasdelay','securitydelay','lateaircraftdelay','tail_number','firstdeptime','totaladdgtime','longestaddgtime','divairportlandings']);
export function classifySourceColumn(name){const n=name.trim().toLowerCase();if(!n)return 'EMPTY_EXPORT_COLUMN';if(schedule.has(n))return 'RETROSPECTIVE_SCHEDULE_CANDIDATE';if(outcomes.has(n)||/^div\d|^divreached|^divactual|^divarr|^divdistance/.test(n))return 'OUTCOME_OR_HINDSIGHT_ONLY';return 'QUARANTINED_NOT_ALLOWLISTED';}
