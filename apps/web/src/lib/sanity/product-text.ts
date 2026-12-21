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
