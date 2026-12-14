/** Resolve upcoming PDP sizes: Storefront → Sanity Connect variants → size guide. */

export type ConnectOption = { name?: string | null; values?: string[] | null };

export type ConnectVariant = {
  gid?: string | null;
  title?: string | null;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  isDeleted?: boolean | null;
};

export type ResolvedSize = { size: string; variantId: string };

/** Shopify one-size products use "Default Title"; show OS on the site. */
export function normaliseSizeLabel(raw: string): string {
  const s = raw.trim();
  if (!s) return s;
  const key = s.toLowerCase().replace(/\s+/g, ' ');
  if (key === 'default title' || key === 'one size' || key === 'onesize' || key === 'os') {
    return 'OS';
  }
  return s;
}

function sizeOptionIndex(options: ConnectOption[] | null | undefined): number {
  const i = (options || []).findIndex((o) => (o.name || '').trim().toLowerCase() === 'size');
  return i >= 0 ? i : 0;
}

function sizeFromVariant(v: ConnectVariant, index: number): string {
  const opts = [v.option1, v.option2, v.option3];
  return normaliseSizeLabel((opts[index] || v.title || '').trim());
}

/** Middle source: productVariant docs from Sanity Connect (even if unpublished on Headless). */
export function sizesFromConnect(
  options: ConnectOption[] | null | undefined,
  variants: ConnectVariant[] | null | undefined,
): ResolvedSize[] {
  const idx = sizeOptionIndex(options);
  const out: ResolvedSize[] = [];
  const seen = new Set<string>();
  for (const v of variants || []) {
    if (v.isDeleted) continue;
    const size = sizeFromVariant(v, idx);
    if (!size || seen.has(size)) continue;
    seen.add(size);
    out.push({ size, variantId: (v.gid || '').trim() });
  }
  return out;
}

export function mergePieceSizes(input: {
  storefront: ResolvedSize[];
  connect: ResolvedSize[];
  guide: string[];
}): ResolvedSize[] {
  const map = (rows: ResolvedSize[]) =>
    rows.map((r) => ({ ...r, size: normaliseSizeLabel(r.size) }));
  if (input.storefront.length) return map(input.storefront);
  if (input.connect.length) return map(input.connect);
  return map(input.guide.map((size) => ({ size, variantId: '' })));
}
