// Agency API keys. A key looks like tvk_<12 hex id>_<43 char secret>; it is shown
// once when made and only a salted scrypt hash is kept. Keys are scoped to one
// agency and can be revoked. Nothing here reaches the network.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readPrivateJson, updatePrivateJson, canonicalUtc, plainObject } from './private-file.mjs';

export const KEY_SCOPES = ['bookings:write', 'bookings:read'];
const AGENCY = /^[a-z0-9][a-z0-9-]{1,39}$/;
const KEY_RE = /^tvk_([0-9a-f]{12})_([A-Za-z0-9_-]{43})$/;
const SCRYPT = { N: 16384, r: 8, p: 1 };
const EMPTY = () => ({ schema: 'travnr-agency-api-keys-v1', keys: [] });

export function validAgencyId(v) { return typeof v === 'string' && AGENCY.test(v); }

function checkKeys(data) {
  if (!plainObject(data) || data.schema !== 'travnr-agency-api-keys-v1' || !Array.isArray(data.keys) || data.keys.length > 500)
    throw Error('Unsupported API key file');
  const fields = ['id', 'agencyId', 'label', 'scopes', 'salt', 'hash', 'createdUtc', 'revokedUtc'];
  for (const k of data.keys) {
    if (!plainObject(k) || Object.keys(k).some(f => !fields.includes(f)) || !/^[0-9a-f]{12}$/.test(k.id) ||
        !validAgencyId(k.agencyId) || typeof k.label !== 'string' || k.label.length > 80 ||
        !Array.isArray(k.scopes) || !k.scopes.length || !k.scopes.every(s => KEY_SCOPES.includes(s)) ||
        !/^[0-9a-f]{32}$/.test(k.salt) || !/^[0-9a-f]{64}$/.test(k.hash) || !canonicalUtc(k.createdUtc) ||
        !(k.revokedUtc === null || canonicalUtc(k.revokedUtc)))
      throw Error('Malformed API key record');
  }
  if (new Set(data.keys.map(k => k.id)).size !== data.keys.length) throw Error('Duplicate API key id');
  return data;
}

const hashOf = (secret, salt) => scryptSync(secret, Buffer.from(salt, 'hex'), 32, SCRYPT).toString('hex');

export function createApiKey(path, { agencyId, label = '', scopes = KEY_SCOPES, now = new Date() }) {
  if (!validAgencyId(agencyId)) throw Error('Agency id must be 2 to 40 lowercase letters, digits or dashes');
  if (!Array.isArray(scopes) || !scopes.length || !scopes.every(s => KEY_SCOPES.includes(s))) throw Error('Unknown key scope');
  const id = randomBytes(6).toString('hex');
  const secret = randomBytes(32).toString('base64url');
  const salt = randomBytes(16).toString('hex');
  const record = { id, agencyId, label: String(label).slice(0, 80), scopes: [...new Set(scopes)], salt,
    hash: hashOf(secret, salt), createdUtc: now.toISOString(), revokedUtc: null };
  updatePrivateJson(path, EMPTY, checkKeys, data => ({ next: { ...data, keys: [...data.keys, record] } }));
  return { key: `tvk_${id}_${secret}`, id, agencyId, scopes: record.scopes };
}

export function listApiKeys(path) {
  return checkKeys(readPrivateJson(path, EMPTY)).keys.map(({ salt, hash, ...rest }) => rest);
}

export function revokeApiKey(path, id, now = new Date()) {
  return updatePrivateJson(path, EMPTY, checkKeys, data => {
    const k = data.keys.find(x => x.id === id);
    if (!k) return { result: false };
    if (k.revokedUtc) return { result: true };
    return { next: { ...data, keys: data.keys.map(x => x.id === id ? { ...x, revokedUtc: now.toISOString() } : x) }, result: true };
  });
}

/** Returns {keyId, agencyId, scopes} for a live key, otherwise null. Same work for unknown ids. */
export function verifyApiKey(path, presented) {
  const m = typeof presented === 'string' ? KEY_RE.exec(presented) : null;
  const keys = checkKeys(readPrivateJson(path, EMPTY)).keys;
  const k = m ? keys.find(x => x.id === m[1]) : null;
  const salt = k?.salt ?? '0'.repeat(32);
  const got = Buffer.from(hashOf(m ? m[2] : 'x'.repeat(43), salt), 'hex');
  const want = Buffer.from(k?.hash ?? '0'.repeat(64), 'hex');
  const same = timingSafeEqual(got, want);
  if (!k || !same || k.revokedUtc) return null;
  return { keyId: k.id, agencyId: k.agencyId, scopes: k.scopes };
}
