import type { ProductText, ProseBlock } from './types';

export function productTextToParagraph(text: string): ProseBlock[] {
  return [
    {
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [{ _type: 'span', text, marks: [] }],
    },
  ];
}

export function hasProductText(body: ProductText): boolean {
  if (!body?.length) return false;
  return body.some((block) =>
    (block.children || []).some((child) => (child.text || '').trim().length > 0),
  );
}

/** Prefer rich careText; during migration, wrap the old plain `care` string. */
export function resolveCare(careText: ProductText, care: string | undefined | null): ProductText {
  if (hasProductText(careText)) return careText;
  const plain = (care || '').trim();
  return plain ? productTextToParagraph(plain) : null;
}

/** Portable Text, or a leftover plain string wrapped as one paragraph. */
export function resolveProductText(value: ProductText | string | null | undefined): ProductText {
  if (typeof value === 'string') {
    const plain = value.trim();
    return plain ? productTextToParagraph(plain) : null;
  }
  return hasProductText(value) ? value : null;
}

/** One unmarked paragraph, so Contact can keep the designed `<p>` markup. */
export function singlePlainParagraph(body: ProductText): string | null {
  if (!body || body.length !== 1) return null;
  const block = body[0];
  if (!block || (block.style && block.style !== 'normal') || block.listItem) return null;
  if ((block.markDefs || []).length) return null;
  const children = block.children || [];
  if (children.some((child) => (child.marks || []).length)) return null;
  const text = children.map((child) => child.text || '').join('');
  return text.trim() ? text : null;
}

/** Piece override first, then the Site settings default. */
export function resolveEditionText(
  piece: ProductText | string | null | undefined,
  fallback: ProductText | string | null | undefined,
): ProductText {
  return resolveProductText(piece) ?? resolveProductText(fallback);
}

export function sizeGuideHasValues(
  guide: { rows?: { label?: string; values?: string[] }[] } | null | undefined,
): boolean {
  return Boolean(
    guide?.rows?.some(
      (row) =>
        (row.label || '').trim().length > 0 ||
        (row.values || []).some((v) => String(v || '').trim().length > 0),
    ),
  );
}

export function showSizeFitAccordion(
  sizeFit: ProductText,
  guide: { rows?: { label?: string; values?: string[] }[] } | null | undefined,
): boolean {
  return hasProductText(sizeFit) || sizeGuideHasValues(guide);
}
