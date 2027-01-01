export const DESTINATION_WEATHER_FRESH_MS=30*60000;
// A request start is not evidence that the report was available. Reject future,
// malformed and stale cache observations even when the report itself is older.
export function destinationWeatherAvailable(report,anchorMs){
 const at=report?.at;
 return Number.isFinite(anchorMs)&&Number.isFinite(at)&&at<=anchorMs&&anchorMs-at<=DESTINATION_WEATHER_FRESH_MS;
}
export function destinationWeatherCompletion(startedAt,completedAt){
 return Number.isFinite(startedAt)&&Number.isFinite(completedAt)&&completedAt>=startedAt?completedAt:null;
}
