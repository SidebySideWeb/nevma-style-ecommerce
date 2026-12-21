/**
 * Dry-run (default) or convert leftover plain editionText strings to productText.
 *
 *   pnpm --filter studio exec tsx scripts/edition-to-rich-text.ts
 *   pnpm --filter studio exec tsx scripts/edition-to-rich-text.ts --write
 *
 * Needs SANITY_STUDIO_PROJECT_ID and SANITY_WRITE_TOKEN.
 */
import { createClient } from '@sanity/client';
import { editionStringToBlocks } from '../migrations/edition-to-rich-text/transform';

const write = process.argv.includes('--write');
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

type Row = { _id: string; title?: string; editionText?: unknown; defaultText?: unknown };

const pieces = await client.fetch<Row[]>(
  `*[_type == "piece" && defined(editionText)]{_id, title, editionText}`,
);
const settings = await client.fetch<Row | null>(
  `*[_id == "siteSettings"][0]{ _id, "editionText": pieceDefaults.editionText }`,
);

let migrate = 0;
let skip = 0;

async function maybeWrite(id: string, path: string, value: unknown, label: string) {
  if (typeof value !== 'string' || !value.trim()) {
    skip += 1;
    return;
  }
  const blocks = editionStringToBlocks(value);
  migrate += 1;
  console.log(`\n=== ${id}  ${label} ===`);
  console.log('BEFORE:\n' + value);
  console.log('AFTER:\n' + blocks.map((b) => b.children[0]!.text).join('\n'));
  if (write) await client.patch(id).set({ [path]: blocks }).commit();
}

for (const piece of pieces) {
  await maybeWrite(piece._id, 'editionText', piece.editionText, piece.title || '');
}
if (settings) await maybeWrite(settings._id, 'pieceDefaults.editionText', settings.editionText, 'Site settings default');

console.log(`\n${write ? 'Wrote' : 'Would write'} ${migrate} document(s); skipped ${skip}.`);
