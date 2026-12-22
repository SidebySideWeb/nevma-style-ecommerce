/**
 * Group pieces by category + colour. Dry run by default.
 *
 *   pnpm --filter studio exec tsx scripts/create-piece-groups.ts
 *   pnpm --filter studio exec tsx scripts/create-piece-groups.ts --write
 *
 * --write asks to confirm unless --yes. Logs every write to backups/piece-groups-log.json.
 */
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@sanity/client';
import { planPieceGroups, type PlanPiece } from '../../web/src/lib/piece-groups';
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

type Row = {
  _id: string;
  title?: string;
  handle?: string;
  colour?: string;
  destination?: string;
  reference?: string;
  group?: string;
  category?: string;
  collection?: string;
  shopifyTitle?: string;
  shopifyHandle?: string;
};

function publishedId(id: string): string {
  return id.replace(/^drafts\./, '');
}

async function confirm(): Promise<boolean> {
  if (!write) return true;
  if (yes) return true;
  if (!input.isTTY) {
    console.error('Refusing --write without a TTY. Pass --yes after you have confirmed.');
    return false;
  }
  const rl = createInterface({ input, output });
  const answer = await rl.question(`Write groups to dataset "${dataset}"? Type yes to continue: `);
  rl.close();
  return answer.trim().toLowerCase() === 'yes';
}

const rows = await client.fetch<Row[]>(
  `*[_type == "piece"]{
    _id, title, colour, destination, reference,
    "handle": coalesce(handle.current, product->store.slug.current),
    "group": group._ref,
    "category": category->name,
    "collection": coalesce(drop->name, drop->code),
    "shopifyTitle": product->store.title,
    "shopifyHandle": product->store.slug.current
  }`,
);

const published = rows.filter((r) => !r._id.startsWith('drafts.'));
const byPublished = new Map(published.map((r) => [r._id, r]));
const draftsByPublished = new Map<string, Row>();
for (const r of rows) {
  if (r._id.startsWith('drafts.')) draftsByPublished.set(publishedId(r._id), r);
}

const planInput: PlanPiece[] = published.map((r) => ({
  id: r._id,
  title: r.title || '',
  handle: r.shopifyHandle || r.handle || '',
  category: r.category || '',
  colour: r.colour || '',
  collection: r.collection || '',
  shopifyTitle: r.shopifyTitle,
  reference: r.reference,
  destination: r.destination,
  groupId: r.group,
}));

const plan = planPieceGroups(planInput);

console.log(`Dataset: ${dataset}`);
console.log(`Mode: ${write ? 'WRITE' : 'dry run'}`);
console.log(`Published pieces: ${published.length}`);
console.log(`Proposed groups: ${plan.groups.length}`);
console.log(`Ungrouped (single category+colour): ${plan.singles.length}`);
for (const s of plan.singles) {
  console.log(
    `  - ${s.title}  [${s.handle}]  category=${JSON.stringify(s.category)}  colour=${JSON.stringify(s.colour)}`,
  );
}

for (const g of plan.groups) {
  console.log(`\n${g.title}`);
  for (const m of g.members) {
    const src = m.destinationSource || 'none';
    const dest = m.destination || '(needs destination)';
    console.log(`  - ${m.title}  [${m.handle}]  → ${dest}  (${src})`);
  }
}

if (plan.needsDestination.length) {
  console.log('\nNeeds destination:');
  for (const m of plan.needsDestination) console.log(`  - ${m.title}  [${m.handle}]`);
}

if (!write) {
  console.log('\nDry run only. Re-run with --write after you confirm.');
  process.exit(0);
}

if (!(await confirm())) {
  console.error('Aborted.');
  process.exit(1);
}

type LogPiece = {
  id: string;
  group?: { old: string | null; new: string };
  destination?: { old: string | null; new: string };
};

const log: { createdAt: string; dataset: string; groups: { id: string; title: string }[]; pieces: LogPiece[] } = {
  createdAt: new Date().toISOString(),
  dataset,
  groups: [],
  pieces: [],
};

for (const g of plan.groups) {
  const existing = g.members.map((m) => byPublished.get(m.id)?.group).find(Boolean);
  const groupId = existing || `pieceGroup.${g.key.replace(/[^a-z0-9]+/g, '-')}`;
  const already = await client.getDocument(groupId);
  if (!already) {
    await client.create({ _id: groupId, _type: 'pieceGroup', title: g.title });
    log.groups.push({ id: groupId, title: g.title });
    console.log(`created ${groupId}`);
  }

  for (const m of g.members) {
    const targets = [m.id, draftsByPublished.has(m.id) ? `drafts.${m.id}` : ''].filter(Boolean);
    for (const id of targets) {
      const current = id.startsWith('drafts.') ? draftsByPublished.get(m.id)! : byPublished.get(m.id)!;
      const patch: Record<string, unknown> = {};
      const entry: LogPiece = { id };
      if (current.group !== groupId) {
        patch.group = { _type: 'reference', _ref: groupId, _weak: true };
        entry.group = { old: current.group || null, new: groupId };
      }
      if (!current.destination?.trim() && m.destination) {
        patch.destination = m.destination;
        entry.destination = { old: current.destination || null, new: m.destination };
      }
      if (!Object.keys(patch).length) continue;
      await client.patch(id).set(patch).commit();
      log.pieces.push(entry);
      console.log(`patched ${id}`);
    }
  }
}

const logPath = resolve(process.cwd(), '../../backups/piece-groups-log.json');
mkdirSync(resolve(process.cwd(), '../../backups'), { recursive: true });
writeFileSync(logPath, JSON.stringify(log, null, 2));
console.log(`\nWrote ${log.groups.length} group(s) and patched ${log.pieces.length} document(s).`);
console.log(`Log: ${logPath}`);
