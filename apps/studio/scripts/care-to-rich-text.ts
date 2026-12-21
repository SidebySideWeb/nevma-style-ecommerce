/**
 * Dry-run (default) or apply care → careText. Migrates published docs and drafts the same way.
 *
 *   pnpm --filter studio exec tsx scripts/care-to-rich-text.ts
 *   pnpm --filter studio exec tsx scripts/care-to-rich-text.ts --write
 *
 * Needs SANITY_STUDIO_PROJECT_ID and SANITY_WRITE_TOKEN.
 */
import { createClient } from '@sanity/client';
import { blocksPlain, careStringToBlocks, sizeTableLooksLikeText } from '../migrations/care-to-rich-text/transform';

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

type PieceRow = {
  _id: string;
  title?: string;
  care?: string;
  careText?: unknown[];
  sizeGuide?: { rows?: { label?: string; values?: string[] }[] };
};

const pieces = await client.fetch<PieceRow[]>(
  `*[_type == "piece"]{_id, title, care, careText, sizeGuide}`,
);

let migrate = 0;
let skip = 0;
const textTables: string[] = [];

for (const piece of pieces) {
  if (sizeTableLooksLikeText(piece.sizeGuide)) {
    textTables.push(`${piece._id}  ${piece.title || ''}`);
  }
  const care = typeof piece.care === 'string' ? piece.care : '';
  const hasCareText = Array.isArray(piece.careText) && piece.careText.length > 0;
  if (!care.trim() || hasCareText) {
    skip += 1;
    continue;
  }
  const blocks = careStringToBlocks(care);
  migrate += 1;
  console.log(`\n=== ${piece._id}  ${piece.title || ''} ===`);
  console.log('BEFORE:\n' + care);
  console.log('AFTER:\n' + blocksPlain(blocks));
  if (write) {
    await client.patch(piece._id).set({ careText: blocks }).unset(['care']).commit({ autoGenerateArrayKeys: true });
  }
}

console.log(`\n${write ? 'Wrote' : 'Would write'} ${migrate} piece(s); skipped ${skip}.`);
if (textTables.length) {
  console.log('\nSize tables that look like text (move into Size and fit · text by hand):');
  for (const line of textTables) console.log('  ' + line);
} else {
  console.log('\nNo size tables looked like free text.');
}
