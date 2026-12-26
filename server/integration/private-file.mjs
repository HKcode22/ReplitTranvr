// Private JSON files for the agency integration (API keys, bookings, webhook
// endpoints, outbox). Owner-only 0600 files under the git-ignored pilot-private
// folder, bounded reads that refuse symlinks, atomic replace, one writer at a time.
// Reuses the booking index helpers as they stand; nothing existing is changed.
import { readBoundedAuditFile, parseAuditJson } from '../../scripts/read-bounded-audit-file.mjs';
import { withBookingIndexWrite, replaceBookingIndex } from '../booking/booking-index-transaction.mjs';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const PRIVATE_LIMIT = 4 * 1024 * 1024;

export function readPrivateJson(path, fallback) {
  let bytes;
  try { bytes = readBoundedAuditFile(path, PRIVATE_LIMIT, { privateOnly: true }); }
  catch (e) {
    if (e.code === 'ENOENT') return fallback();
    throw Error('Refusing symlink, non-private, empty or oversized integration file');
  }
  return parseAuditJson(bytes);
}

export function writePrivateJson(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const bytes = JSON.stringify(value, null, 1) + '\n';
  if (Buffer.byteLength(bytes) > PRIVATE_LIMIT) throw Error('Integration private file size limit');
  replaceBookingIndex(path, bytes);
}

/** Read, change and write one private file under its exclusive lock. */
export function updatePrivateJson(path, fallback, validate, change) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  return withBookingIndexWrite(path, () => {
    const current = validate(readPrivateJson(path, fallback));
    const { next, result } = change(current);
    if (next !== undefined) writePrivateJson(path, validate(next));
    return result;
  });
}

export const canonicalUtc = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
export const plainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
