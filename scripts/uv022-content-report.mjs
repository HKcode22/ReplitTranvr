// What the collected data actually contains (f.8 section 17.2), from the history
// tables. Read only. Counts only: run logs are public, so no airport, airline or
// destination code is printed. Aircraft chains are not counted, because no
// aircraft identity is kept long term.

const SUMMARY=
 "SELECT count(*)::int rows,count(DISTINCT airport_icao)::int airports,"+
 "count(DISTINCT group_code) FILTER (WHERE group_kind='AIRLINE')::int airlines,"+
 "count(DISTINCT group_code) FILTER (WHERE group_kind='DESTINATION')::int destinations,"+
 "count(DISTINCT window_start_utc::date)::int days,"+
 "count(DISTINCT extract(hour FROM window_start_utc))::int window_start_hours,"+
 // One airline row per board covers each departure once; destination rows repeat them.
 "COALESCE(sum(departures) FILTER (WHERE group_kind='AIRLINE'),0)::int departures,"+
 "COALESCE(sum(revised) FILTER (WHERE group_kind='AIRLINE'),0)::int revised,"+
 "COALESCE(sum(late) FILTER (WHERE group_kind='AIRLINE'),0)::int late,"+
 "COALESCE(sum(cancelled) FILTER (WHERE group_kind='AIRLINE'),0)::int cancelled "+
 "FROM uv022_research.board_group_summary WHERE window_start_utc>=$1";

const share=(part,whole)=>whole>0?Math.round(part/whole*10000)/10000:null;

export async function readContentReport(client,sinceUtc){
 const found=await client.query("SELECT to_regclass('uv022_research.board_group_summary') IS NOT NULL AS x");
 if(found.rows[0]?.x!==true)return {status:"UV022_CONTENT_REPORT_NO_HISTORY_TABLE"};
 const r=(await client.query(SUMMARY,[sinceUtc])).rows[0];
 // Boards are read more than once per window, so these are readings, not flights.
 return {status:"UV022_CONTENT_REPORT",sinceUtc,boardGroupReadings:r.rows,airports:r.airports,airlines:r.airlines,
  destinations:r.destinations,days:r.days,windowStartHours:r.window_start_hours,departureReadings:r.departures,
  revisedShare:share(r.revised,r.departures),lateShare:share(r.late,r.departures),cancelledShare:share(r.cancelled,r.departures)};
}
