#!/usr/bin/env node
// X69: check dated, sourced waiver records before anyone relies on them. Reports only; it never edits the rules engine.
// Usage: node scripts/pilot-waiver-intake.mjs waivers.json [YYYY-MM-DD]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DAY = 86400000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = v => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v)) && new Date(Date.parse(v)).toISOString().startsWith(v);

export function checkWaiver(w, asOf, maxAgeHours = 24) {
  const problems = [];
  const now = Date.parse(asOf);
  if (Number.isNaN(now)) throw new Error('asOf must be a date or time');
  const today = new Date(now).toISOString().slice(0, 10);
  for (const k of ['id', 'carrier']) if (!w?.[k]) problems.push(`missing ${k}`);
  if (!/^https:\/\//.test(w?.source?.url ?? w?.sourceUrl ?? '')) problems.push('missing https source link');
  if (!Array.isArray(w?.airports) || !w.airports.length) problems.push('lists no airports');
  for (const k of ['originalTravelStart', 'originalTravelEnd']) if (!isDate(w?.[k])) problems.push(`bad ${k}`);
  for (const k of ['ticketedOnOrBefore', 'newTravelEnd', 'rebookByDate']) if (w?.[k] != null && !isDate(w[k])) problems.push(`bad ${k}`);
  if (isDate(w?.originalTravelStart) && isDate(w?.originalTravelEnd) && w.originalTravelStart > w.originalTravelEnd) problems.push('travel start after end');
  const checked = Date.parse(w?.lastVerifiedAt ?? '');
  let state = 'USABLE';
  if (Number.isNaN(checked)) problems.push('never verified (no lastVerifiedAt)');
  else if (checked > now) problems.push('verified in the future');
  const lastDay = [w?.rebookByDate, w?.newTravelEnd, w?.originalTravelEnd].filter(isDate).sort().at(-1);
  if (problems.length) state = 'INVALID';
  else if (w.status !== 'active') state = 'NOT_ACTIVE';
  else if (today > lastDay) state = 'EXPIRED';
  else if (now - checked > maxAgeHours * DAY / 24) state = 'RECHECK_REQUIRED';
  return { id: w?.id ?? null, state, problems, lastDay: lastDay ?? null };
}

export function checkAll(records, asOf, maxAgeHours) {
  const seen = new Set();
  const results = records.map(w => {
    const r = checkWaiver(w, asOf, maxAgeHours);
    if (r.id && seen.has(r.id)) { r.state = 'INVALID'; r.problems.push('duplicate id'); }
    seen.add(r.id);
    return r;
  });
  const counts = {};
  for (const r of results) counts[r.state] = (counts[r.state] ?? 0) + 1;
  return { asOf, counts, results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, asOf = new Date().toISOString()] = process.argv.slice(2);
  if (!file) { console.error('usage: node scripts/pilot-waiver-intake.mjs waivers.json [asOf]'); process.exit(2); }
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const report = checkAll(raw.waivers ?? raw, asOf);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.results.some(r => r.state === 'INVALID') ? 1 : 0);
}
