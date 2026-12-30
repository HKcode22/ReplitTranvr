import test from "node:test";
import assert from "node:assert/strict";
import {extraSourceNames,assessSourceFill,yieldAlarmSettings} from "../scripts/uv022-collection-yield.mjs";
import {loadExtendedParts} from "../server/collection/extended-features.mjs";

const settings=yieldAlarmSettings(process.cwd()).extraSources;
test("every source the alarm watches exists in the input lists",()=>{
 const groups=extraSourceNames(loadExtendedParts());
 for(const source of Object.keys(settings.minimumShare))assert.ok(groups[source]?.length,source);
});
test("a source that stopped alarms; a healthy one and a small sample do not",()=>{
 assert.deepEqual(assessSourceFill({NOAA_METAR:{records:40,held:0},NOAA_TAF:{records:40,held:30}},settings),
  [{problem:"INPUT_SOURCE_STOPPED",source:"NOAA_METAR",held:0,of:40}]);
 assert.deepEqual(assessSourceFill({NOAA_METAR:{records:19,held:0}},settings),[]);
 assert.deepEqual(assessSourceFill(null,settings),[{problem:"EXTRA_SOURCES_UNREADABLE"}]);
});
