// Storage for the live feed: the daily outcome log, frozen scores, alerts, caches and the unit ledger.
//   LIVE_STORE=fs (default)  files under LIVE_DATA_DIR (default pilot-private/live, git-ignored, owner-only permissions)
//   LIVE_STORE=replit        Replit Object Storage (needs `npm install --no-save @replit/object-storage` in the build step)
// Nothing here holds traveler names, PNRs, ticket numbers or contact details: only public flight facts and model scores.
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, existsSync, lstatSync } from 'node:fs';
import { dirname, join, resolve, relative, isAbsolute, sep } from 'node:path';
import { randomBytes } from 'node:crypto';

export function fsStore(root = resolve(process.env.LIVE_DATA_DIR || 'pilot-private/live')) {
  const base = resolve(root);
  const full = p => {
    const f = resolve(base, p);
    const rel = relative(base, f);
    if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))
      throw Error('Path escapes the live data folder');
    // Refuse existing symlink components rather than following them out of the
    // private data folder. This is a local best-effort check, not a distributed lease.
    let part = base;
    const check = name => {
      try { if (lstatSync(name).isSymbolicLink()) throw Error('Live data path contains a symlink'); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
    };
    check(base);
    for (const piece of rel.split(sep).filter(Boolean)) {part=join(part,piece);check(part);}
    return f;
  };
  return {
    kind: 'fs', root,
    async read(p) { try { return readFileSync(full(p), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } },
    async write(p, text) {
      const f = full(p); mkdirSync(dirname(f), { recursive: true, mode: 0o700 });
      const tmp = f + '.' + randomBytes(5).toString('hex') + '.part';
      writeFileSync(tmp, text, { mode: 0o600 }); renameSync(tmp, f);
    },
    async list(prefix) {
      const dir = full(prefix);
      if (!existsSync(dir)) return [];
      const out = [];
      const walk = (d, rel) => {
        for (const e of readdirSync(d, { withFileTypes: true })) {
          if (e.name.endsWith('.part')) continue;
          if (e.isDirectory()) walk(join(d, e.name), join(rel, e.name)); else out.push(join(prefix, rel, e.name));
        }
      };
      walk(dir, '');
      return out.sort();
    },
  };
}

export async function replitStore(bucketPrefix = process.env.LIVE_OBJECT_PREFIX || 'travnr-live/') {
  let mod;
  try { mod = await import('@replit/object-storage'); } catch {
    throw Error('LIVE_STORE=replit needs @replit/object-storage: add `npm install --no-save @replit/object-storage` to the deployment build command');
  }
  const client = new mod.Client();
  const unwrap = r => { if (r && typeof r === 'object' && 'ok' in r) { if (!r.ok) throw Error(String(r.error?.message ?? r.error)); return r.value; } return r; };
  return {
    kind: 'replit', root: bucketPrefix,
    async read(p) {
      const r = await client.downloadAsText(bucketPrefix + p);
      if (r && r.ok === false) return null;
      return unwrap(r);
    },
    async write(p, text) { unwrap(await client.uploadFromText(bucketPrefix + p, text)); },
    async list(prefix) {
      const items = unwrap(await client.list({ prefix: bucketPrefix + prefix })) ?? [];
      return items.map(o => (o.name ?? o.key ?? String(o)).slice(bucketPrefix.length)).sort();
    },
  };
}

export async function openStore(env = process.env) {
  return (env.LIVE_STORE || 'fs') === 'replit' ? replitStore() : fsStore(resolve(env.LIVE_DATA_DIR || 'pilot-private/live'));
}

/** In-memory store for tests and dry runs. */
export function memoryStore() {
  const m = new Map();
  return {
    kind: 'memory', root: 'memory', files: m,
    async read(p) { return m.has(p) ? m.get(p) : null; },
    async write(p, text) { m.set(p, text); },
    async list(prefix) { return [...m.keys()].filter(k => k.startsWith(prefix)).sort(); },
  };
}

export async function readJson(store, p, fallback = null) {
  const t = await store.read(p);
  return t === null ? fallback : JSON.parse(t);
}
export const writeJson = (store, p, v) => store.write(p, JSON.stringify(v, null, 1) + '\n');
export async function appendJsonl(store, p, rows) {
  const old = (await store.read(p)) ?? '';
  await store.write(p, old + rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
}
export async function readJsonl(store, p) {
  const t = await store.read(p);
  return t ? t.split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
}

/** Unit ledger kept in the store, so the daily cap holds across restarts. */
export function storeLedger(store) {
  const path = day => `ledger/units-${day}.json`;
  return {
    async spent(day) { return (await readJson(store, path(day), { units: 0 })).units; },
    async add(day, units, kind) {
      const cur = await readJson(store, path(day), { units: 0, byKind: {} });
      cur.units += units; cur.byKind = cur.byKind ?? {}; cur.byKind[kind] = (cur.byKind[kind] ?? 0) + units;
      await writeJson(store, path(day), cur);
    },
  };
}
