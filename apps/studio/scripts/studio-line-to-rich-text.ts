/**
 * Dry-run (default) or convert leftover plain studioLine strings to productText.
 *
 *   pnpm --filter studio exec tsx scripts/studio-line-to-rich-text.ts
 *   pnpm --filter studio exec tsx scripts/studio-line-to-rich-text.ts --write
 *
 * Needs SANITY_STUDIO_PROJECT_ID and SANITY_WRITE_TOKEN.
 */
import { createClient } from '@sanity/client';
import { studioLineToBlocks } from '../migrations/studio-line-to-rich-text/transform';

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

type Row = { _id: string; studioLine?: unknown };

const rows = await client.fetch<Row[]>(
  `*[_id in ["siteSettings", "drafts.siteSettings"]]{_id, studioLine}`,
);

let migrate = 0;
let skip = 0;

for (const row of rows) {
  if (typeof row.studioLine !== 'string' || !row.studioLine.trim()) {
    skip += 1;
    continue;
  }
  const blocks = studioLineToBlocks(row.studioLine);
  migrate += 1;
  console.log(`\n=== ${row._id} ===`);
  console.log('BEFORE:\n' + row.studioLine);
  console.log('AFTER:\n' + blocks.map((b) => b.children[0]!.text).join('\n'));
  if (write) await client.patch(row._id).set({ studioLine: blocks }).commit();
}

console.log(`\n${write ? 'Wrote' : 'Would write'} ${migrate} document(s); skipped ${skip}.`);
