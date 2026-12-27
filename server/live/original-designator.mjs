// Strict retained-flight candidate only; legacy research keys are unchanged.
// A carrier prefix is not proof of a codeshare's operating flight number.
export function originalDesignatorStatus(row,marketing,digits,operator,carrierMap){
 const number=typeof row?.number==='string'?row.number.trim().toUpperCase():'';
 const match=/^(?:([A-Z][A-Z0-9]|[0-9][A-Z])\s*)?(\d{1,4})$/.exec(number);
 if(!match||String(Number(match[2]))!==digits||Number(match[2])===0||(match[1]&&match[1]!==marketing))return 'UNSUPPORTED_OR_SUFFIXED_DESIGNATOR';
 const iata=typeof row?.airline?.iata==='string'?row.airline.iata.trim().toUpperCase():'';
 if(iata!==marketing)return 'MARKETING_CARRIER_NOT_CORROBORATED';
 if(operator!==marketing)return 'OPERATING_NUMBER_UNRESOLVED';
 const icao=typeof row?.airline?.icao==='string'?row.airline.icao.trim().toUpperCase():'';
 const callsign=typeof row?.callSign==='string'?row.callSign.trim().toUpperCase():'';
 const codes=[icao,callsign?callsign.slice(0,3):''].filter(Boolean);
 if(!codes.length||codes.some(c=>!Object.hasOwn(carrierMap,c)||carrierMap[c]!==marketing))return 'OPERATING_CARRIER_UNCORROBORATED';
 return 'SAME_CARRIER_DESIGNATOR_CANDIDATE_ONLY';
}
