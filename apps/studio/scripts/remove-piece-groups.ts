/**
 * Undo create-piece-groups. Dry run by default.
 *
 *   pnpm --filter studio exec tsx scripts/remove-piece-groups.ts
 *   pnpm --filter studio exec tsx scripts/remove-piece-groups.ts --write
 */
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@sanity/client';
import { loadStudioEnv } from './load-env';

loadStudioEnv();

const write = process.argv.includes('--write');
const yes = process.argv.includes('--yes');
const projectId = process.env.SANITY_STUDIO_PROJECT_ID || process.env.PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.SANITY_STUDIO_DATASET || process.env.PUBLIC_SANITY_DATASET || 'production';
const token = process.env.SANITY_WRITE_TOKEN;

if (!projectId || !token) {
  console.error('Need SANITY_STUDIO_PROJECT_ID and SANITY_WRITE_TOKEN');
  process.exit(1);
}

const client = createClient({
  projectId,
  dataset,
  token,
  apiVersion: '2026-10-01',
  useCdn: false,
  perspective: 'raw',
});

type Log = {
  groups?: { id: string }[];
  pieces?: { id: string; group?: { old: string | null }; destination?: { old: string | null; new: string } }[];
};

async function confirm(): Promise<boolean> {
  if (!write) return true;
  if (yes) return true;
  if (!input.isTTY) {
    console.error('Refusing --write without a TTY. Pass --yes after you have confirmed.');
    return false;
  }
  const rl = createInterface({ input, output });
  const answer = await rl.question(`Undo groups on dataset "${dataset}"? Type yes to continue: `);
  rl.close();
  return answer.trim().toLowerCase() === 'yes';
}

const logPath = resolve(process.cwd(), '../../backups/piece-groups-log.json');
const log: Log | null = existsSync(logPath) ? (JSON.parse(readFileSync(logPath, 'utf8')) as Log) : null;

console.log(`Dataset: ${dataset}`);
console.log(`Mode: ${write ? 'WRITE' : 'dry run'}`);
console.log(log ? `Log: ${logPath}` : 'Log missing — fallback: unset group on all pieces, delete all pieceGroup docs, leave destination.');

type Action = { id: string; unset: string[] };
const actions: Action[] = [];
const deletes: string[] = [];

if (log) {
  for (const piece of log.pieces || []) {
    const unset: string[] = [];
    if (piece.group) unset.push('group');
    if (piece.destination) unset.push('destination');
    if (unset.length) actions.push({ id: piece.id, unset });
  }
  for (const g of log.groups || []) deletes.push(g.id);
} else {
  const pieces = await client.fetch<{ _id: string }[]>('*[_type == "piece" && defined(group)]{_id}');
  for (const p of pieces) actions.push({ id: p._id, unset: ['group'] });
  const groups = await client.fetch<{ _id: string }[]>('*[_type == "pieceGroup"]{_id}');
  for (const g of groups) deletes.push(g._id);
}

for (const a of actions) console.log(`unset ${a.unset.join(', ')} on ${a.id}`);
for (const id of deletes) console.log(`delete ${id}`);
console.log(`\n${actions.length} piece patch(es), ${deletes.length} group delete(s).`);

if (!write) {
  console.log('Dry run only. Re-run with --write after you confirm.');
  process.exit(0);
}

if (!(await confirm())) {
  console.error('Aborted.');
  process.exit(1);
}

for (const a of actions) {
  await client.patch(a.id).unset(a.unset).commit();
  console.log(`patched ${a.id}`);
}
for (const id of deletes) {
  await client.delete(id);
  console.log(`deleted ${id}`);
}
console.log('Undo complete.');
