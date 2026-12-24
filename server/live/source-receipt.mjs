// Local original provider evidence; no acquisition, rights grant or model admission.
import { mkdirSync, mkdtempSync, lstatSync, openSync, writeFileSync, fsyncSync, closeSync, readFileSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { createHash } from 'node:crypto';
export const MAX_ADB_ORIGINAL_BYTES = 8 * 1024 * 1024;
const sha = b => createHash('sha256').update(b).digest('hex');
const clock = n => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000;
function privateDir(p) {
  const s = lstatSync(p);
  if (!s.isDirectory() || s.isSymbolicLink() || (s.mode & 0o077) !== 0)
    throw Error('Provider receipt directory is not private');
}
function syncDir(p) { const fd = openSync(p, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); } }
function writeOnce(p, bytes) {
  const fd = openSync(p, 'wx', 0o600);
  try { writeFileSync(fd, bytes); fsyncSync(fd); } finally { closeSync(fd); }
  if (sha(readFileSync(p)) !== sha(bytes)) throw Error('Provider original readback mismatch');
}
export async function readBoundedOriginal(response, signal) {
  if (signal?.aborted) throw Error('Provider receipt aborted');
  if (response.body == null) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = []; let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal?.aborted) throw Error('Provider receipt aborted');
      if (done) break;
      if (!(value instanceof Uint8Array)) throw Error('Invalid original response chunk');
      total += value.byteLength;
      if (total > MAX_ADB_ORIGINAL_BYTES) throw Error('Provider original exceeds byte limit');
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, total);
  } finally { reader.releaseLock(); }
}
export function createOriginalReceiptWriter(root, now = Date.now) {
  const base = resolve(root);
  privateDir(base);
  const dir = join(base, 'provider-originals');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  privateDir(dir);
  syncDir(base);
  return ({ provider, kind, path, status, requestedAt, receivedAt, body }) => {
    if (!['apimarket', 'rapidapi'].includes(provider) ||
      !['board', 'flight', 'reg', 'airport', 'aircraft', 'history'].includes(kind) ||
      typeof path !== 'string' || !/^\/(flights|airports|aircrafts)\//.test(path) || path.length > 2048 ||
      /[\r\n]/.test(path) || !Number.isInteger(status) || status < 100 || status > 599 ||
      !clock(requestedAt) || !clock(receivedAt) || receivedAt < requestedAt ||
      !Buffer.isBuffer(body) || body.length > MAX_ADB_ORIGINAL_BYTES) throw Error('Invalid provider original receipt');
    privateDir(base); privateDir(dir);
    const entry = mkdtempSync(join(dir, 'receipt-'));
    privateDir(entry);
    writeOnce(join(entry, 'body.bin'), body);
    syncDir(entry);
    const durableAt = now();
    if (!clock(durableAt) || durableAt < receivedAt) throw Error('Provider durable clock reversed');
    const manifest = { schema: 'travnr-pilot-adb-original-v1', provider, kind, requestPath: path, httpStatus: status,
      requestedAtUtc: new Date(requestedAt).toISOString(), receivedAtUtc: new Date(receivedAt).toISOString(),
      bodyDurableReadbackUtc: new Date(durableAt).toISOString(), originalBytes: body.length, originalSha256: sha(body),
      independentlyAuthenticatedProvider: false, commercialRightsVerifiedByWriter: false,
      operatingFlightAssociationVerified: false, qualifiedTMinusPrediction: false, customerReady: false };
    writeOnce(join(entry, 'receipt.json'), Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));
    syncDir(entry); syncDir(dir);
    // Receipt ID is a local directory locator, not an additional manifest claim.
    return { ...manifest, receiptId: basename(entry) };
  };
}
