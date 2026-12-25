// Process-local linkage of a parsed response to its retained original.
// This is custody metadata, not provider authentication or source qualification.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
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
  // Parse independently from retained bytes; a caller cannot attach an authentic
  // body hash to a different object or overwrite a previous receipt binding.
  let original;
  try {
    const decoded = new TextDecoder('utf-8', {fatal:true}).decode(body);
    original = decoded ? JSON.parse(decoded) : null;
  } catch {
    throw Error('Original provider response link payload invalid');
  }
  if (!isDeepStrictEqual(value, original))
    throw Error('Original provider response link payload mismatch');
  if (value !== null && typeof value === 'object') {
    if (links.has(value)) throw Error('Original provider response already bound');
    const link = Object.freeze({ receiptId: receipt.receiptId, kind,
      originalSha256: receipt.originalSha256, receivedAtUtc: receipt.receivedAtUtc,
      bodyDurableReadbackUtc: receipt.bodyDurableReadbackUtc });
    links.set(value, { link, original });
  }
  return value;
}
export function sourceReceiptFor(value, kind, asOf) {
  const entry = value !== null && typeof value === 'object' ? links.get(value) : undefined;
  if (!entry) return null;
  const {link, original} = entry;
  if (link.kind !== kind || !Number.isSafeInteger(asOf) || stamp(link.bodyDurableReadbackUtc) > asOf)
    throw Error('Original provider response link outside source scope or clock');
  if (!isDeepStrictEqual(value, original))
    throw Error('Original provider response link payload changed');
  return link;
}
