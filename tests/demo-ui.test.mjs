import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../server/ui/demo.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../server/ui/demo.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../server/ui/demo.css',import.meta.url),'utf8');
test('illustrative presets are historical and the decision table is discoverably scrollable',()=>{
 assert.match(js,/const date='2026-05-15'/);
 assert.doesNotMatch(js,/new Date\(\)\.toISOString/);
 assert.match(html,/Invented schedules.*not actual historical flights/);
 assert.match(html,/not a live forecast for the selected date/);
 assert.match(html,/Scroll sideways if needed to see all columns/);
 assert.match(html,/class="table-scroll decision-table" tabindex="0" role="region" aria-label="Synthetic decision results"/);
 assert.match(css,/\.decision-table td,\.decision-table th\{white-space:normal/);
});
