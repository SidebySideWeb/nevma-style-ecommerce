/**
 * One-shot: mark every piece reference as weak so pieces can be unpublished/deleted.
 * node scripts/weaken-piece-refs.mjs
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = {};
for (const line of readFileSync(resolve(root, '.env'), 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const i = t.indexOf('=');
  if (i === -1) continue;
  let v = t.slice(i + 1).trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  env[t.slice(0, i).trim()] = v;
}

const projectId = env.PUBLIC_SANITY_PROJECT_ID;
const dataset = env.PUBLIC_SANITY_DATASET || 'production';
const token = env.SANITY_WRITE_TOKEN;
if (!projectId || !token) throw new Error('PUBLIC_SANITY_PROJECT_ID and SANITY_WRITE_TOKEN required');

const api = `https://${projectId}.api.sanity.io/v2021-10-21/data`;

async function query(q) {
  const res = await fetch(`${api}/query/${dataset}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ query: q }),
  });
  if (!res.ok) throw new Error(`query ${res.status}: ${await res.text()}`);
  return (await res.json()).result;
}

function weakenArray(arr) {
  if (!Array.isArray(arr)) return { changed: false, next: arr };
  let changed = false;
  const next = arr.map((item) => {
    if (item && item._type === 'reference' && item._ref && item._weak !== true) {
      changed = true;
      return { ...item, _weak: true };
    }
    return item;
  });
  return { changed, next };
}

const docs = await query(`*[
  defined(pieces) || defined(otherColours) || defined(wearWith.pieces) || defined(hero.piece)
]{
  _id,
  pieces,
  otherColours,
  "wearPieces": wearWith.pieces,
  "heroPiece": hero.piece
}`);

const mutations = [];
for (const d of docs) {
  const set = {};
  const p = weakenArray(d.pieces);
  if (p.changed) set.pieces = p.next;
  const o = weakenArray(d.otherColours);
  if (o.changed) set.otherColours = o.next;
  const w = weakenArray(d.wearPieces);
  if (w.changed) set['wearWith.pieces'] = w.next;
  if (
    d.heroPiece &&
    d.heroPiece._type === 'reference' &&
    d.heroPiece._ref &&
    d.heroPiece._weak !== true
  ) {
    set['hero.piece'] = { ...d.heroPiece, _weak: true };
  }
  if (Object.keys(set).length) {
    mutations.push({ patch: { id: d._id, set } });
    console.log('weaken', d._id, Object.keys(set).join(','));
  }
}

if (!mutations.length) {
  console.log('nothing to patch');
  process.exit(0);
}

const res = await fetch(`${api}/mutate/${dataset}?returnIds=true`, {
  method: 'POST',
  headers: {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
  },
  body: JSON.stringify({ mutations }),
});
if (!res.ok) throw new Error(`mutate ${res.status}: ${await res.text()}`);
console.log('patched', mutations.length, 'docs', await res.json());
