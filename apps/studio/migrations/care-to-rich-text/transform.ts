/** Plain care string → Sanity productText blocks. Pure; used by the migration and tests. */

export type CareSpan = { _type: 'span'; _key: string; text: string; marks: string[] };
export type CareBlock = {
  _type: 'block';
  _key: string;
  style: 'normal' | 'h4';
  markDefs: [];
  children: CareSpan[];
  listItem?: 'bullet';
  level?: number;
};

let seq = 0;
function key(prefix: string): string {
  seq += 1;
  return `${prefix}${seq.toString(36)}`;
}

function span(text: string, marks: string[] = []): CareSpan {
  return { _type: 'span', _key: key('s'), text, marks };
}

function para(children: CareSpan[]): CareBlock {
  return { _type: 'block', _key: key('b'), style: 'normal', markDefs: [], children };
}

function heading(text: string): CareBlock {
  return { _type: 'block', _key: key('b'), style: 'h4', markDefs: [], children: [span(text)] };
}

function bullet(text: string): CareBlock {
  return {
    _type: 'block',
    _key: key('b'),
    style: 'normal',
    listItem: 'bullet',
    level: 1,
    markDefs: [],
    children: [span(text)],
  };
}

function sentenceCaseWord(word: string): string {
  const lower = word.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Leading ALL-CAPS word → h4 label; leftover text stays a paragraph. */
function labeledBlocks(text: string): CareBlock[] {
  const m = text.match(/^([A-Z]{2,})\b\s*(.*)$/s);
  if (!m) return [para([span(text)])];
  const rest = (m[2] ?? '').trim();
  const blocks = [heading(sentenceCaseWord(m[1]!))];
  if (rest) blocks.push(para([span(rest)]));
  return blocks;
}

function splitBullets(line: string): { intro: string; items: string[] } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (/^(\*|-|•)\s+/.test(trimmed) && !/\s\*\s/.test(trimmed)) {
    return { intro: '', items: [trimmed.replace(/^(\*|-|•)\s+/, '')] };
  }
  if (/\s\*\s/.test(trimmed) || trimmed.startsWith('* ') || trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
    const parts = trimmed.split(/\s+\*\s+/);
    if (parts.length < 2 && !/^(\*|-|•)\s+/.test(trimmed)) return null;
    const intro = parts[0]!.replace(/^(\*|-|•)\s+/, '').trim();
    const items = parts.slice(1).map((p) => p.replace(/^(\*|-|•)\s+/, '').trim()).filter(Boolean);
    if (!items.length) return null;
    return { intro, items };
  }
  return null;
}

/** Split a leftover intro that still contains a second ALL-CAPS label (… Polyester CARE). */
function splitTrailingLabel(intro: string): string[] {
  const m = intro.match(/^(.*\S)\s+([A-Z]{2,})$/);
  if (!m) return [intro];
  return [m[1]!, m[2]!];
}

export function careStringToBlocks(input: string): CareBlock[] {
  seq = 0;
  const raw = (input || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return [];
  const lines = raw.split('\n');
  const out: CareBlock[] = [];
  for (const line of lines) {
    const bullets = splitBullets(line);
    if (bullets) {
      if (bullets.intro) {
        for (const part of splitTrailingLabel(bullets.intro)) out.push(...labeledBlocks(part));
      }
      for (const item of bullets.items) out.push(bullet(item));
      continue;
    }
    const text = line.trim();
    if (!text) continue;
    out.push(...labeledBlocks(text));
  }
  return out;
}

export function blocksPlain(blocks: CareBlock[]): string {
  return blocks
    .map((b) => {
      const text = b.children.map((c) => c.text).join('');
      return b.listItem === 'bullet' ? `• ${text}` : text;
    })
    .join('\n');
}

function isMeasurement(cell: string): boolean {
  return /^\[?\d+([.,]\d+)?\]?(\s*(cm|mm|in))?"?$/i.test(cell.trim());
}

function labelRepeatsSection(label: string): boolean {
  return /^(size\s*(and|&)\s*fit|care)$/i.test(label.trim());
}

/** Flag tables editors used as free text: section-name labels, or non-measurement cells. */
export function sizeTableLooksLikeText(guide: {
  rows?: { label?: string; values?: string[] }[];
} | null | undefined): boolean {
  for (const row of guide?.rows || []) {
    const label = (row.label || '').trim();
    if (label && labelRepeatsSection(label)) return true;
    const values = (row.values || []).map((c) => String(c).trim()).filter(Boolean);
    if (values.some((c) => !isMeasurement(c))) return true;
  }
  return false;
}
