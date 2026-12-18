export function validOptionalPreValue(field:string,value:unknown):boolean;
export function selectLatestPreObservation<T extends {value:string|number|boolean|null;source:string;sourceVersion:string;at:number}>(candidates:readonly T[]):{selected:T|null;reason:"NO_RECORD"|"AMBIGUOUS_LATEST_SOURCE"|"SOURCE_VALUE_MISSING"|null};
