// Process-local linkage of a parsed response to its retained original.
// This is custody metadata, not provider authentication or source qualification.
import { createHash } from 'node:crypto';
const links = new WeakMap();
const stamp = s => {
  const n = typeof s === 'string' ? Date.parse(s) : NaN;
  return Number.isFinite(n) && new Date(n).toISOString() === s ? n : NaN;
};
export function bindOriginalResponse(value, receipt, context) {
  // Legacy injected observers may return no receipt. Never invent a link.
  if (receipt === null || typeof receipt !== 'object' || receipt.receiptId === undefined) return value;
  const { provider, kind, path, status, requestedAt, receivedAt, body } = context;
  const durable = stamp(receipt.bodyDurableReadbackUtc);
  if (!/^receipt-[A-Za-z0-9]{6}$/.test(receipt.receiptId) ||
      receipt.schema !== 'travnr-pilot-adb-original-v1' || receipt.provider !== provider ||
      receipt.kind !== kind || receipt.requestPath !== path || receipt.httpStatus !== status ||
      stamp(receipt.requestedAtUtc) !== requestedAt || stamp(receipt.receivedAtUtc) !== receivedAt ||
      !Number.isFinite(durable) || durable < receivedAt || receivedAt < requestedAt ||
      !Buffer.isBuffer(body) || receipt.originalBytes !== body.length ||
      receipt.originalSha256 !== createHash('sha256').update(body).digest('hex'))
    throw Error('Original provider response link mismatch');
  if (value !== null && typeof value === 'object') {
    links.set(value, Object.freeze({ receiptId: receipt.receiptId, kind,
      originalSha256: receipt.originalSha256, receivedAtUtc: receipt.receivedAtUtc,
      bodyDurableReadbackUtc: receipt.bodyDurableReadbackUtc }));
  }
  return value;
}
export function sourceReceiptFor(value, kind, asOf) {
  const r = value !== null && typeof value === 'object' ? links.get(value) : undefined;
  if (!r) return null;
  if (r.kind !== kind || !Number.isFinite(asOf) || stamp(r.bodyDurableReadbackUtc) > asOf)
    throw Error('Original provider response link outside source scope or clock');
  return r;
}
