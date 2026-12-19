export function validOptionalPreValue(field:string,value:unknown):boolean;
export function validSelectedPreValue(field:string,value:unknown):boolean;
export const PRE_SOURCE_SLOT_COUNTS:Readonly<Record<"AERODATABOX_FIDS"|"NOAA_METAR"|"NOAA_TAF"|"ADSB_LOL"|"REVIEWED_HISTORIC_CONTEXT",number>>;
export function selectLatestPreObservation<T extends {value:string|number|boolean|null;source:string;sourceVersion:string;at:number}>(candidates:readonly T[]):{selected:T|null;reason:"NO_RECORD"|"AMBIGUOUS_LATEST_SOURCE"|"SOURCE_VALUE_MISSING"|null};
