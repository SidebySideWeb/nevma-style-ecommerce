import { sizeChipAria, sizeSummary } from './commerce/edition';
import type { EditionState, PieceVariant } from './commerce/types';
import {
  mergePieceSizes,
  sizesFromConnect,
  type ConnectOption,
  type ConnectVariant,
} from './preorder/sizes';
import { ui } from '../content/ui';

export type SizeChip = {
  size: string;
  href: string;
  soldOut: boolean;
  lastOne: boolean;
  aria: string;
};

export type SizeRow = {
  label: string;
  comingSoon: string;
  soldOutLine: string;
  chips: SizeChip[];
};

export type SizeSource = {
  handle: string;
  state: EditionState;
  variants: Pick<PieceVariant, 'id' | 'size' | 'quantityAvailable'>[];
  connectOptions?: ConnectOption[] | null;
  connectVariants?: ConnectVariant[] | null;
  guideSizes?: string[] | null;
  showEditionNumbers: boolean;
};

function resolvedSizes(input: SizeSource) {
  return mergePieceSizes({
    storefront: input.variants.map((v) => ({ size: v.size, variantId: v.id })),
    connect: sizesFromConnect(input.connectOptions, input.connectVariants),
    guide: input.guideSizes || [],
  });
}

/** Drop-page size row: Storefront → Connect → size guide. Empty when no source exists. */
export function buildSizeRow(input: SizeSource): SizeRow {
  const sizes = resolvedSizes(input);
  const empty: SizeRow = { label: '', comingSoon: '', soldOutLine: '', chips: [] };
  if (!sizes.length) return empty;

  const qtyBySize = new Map(input.variants.map((v) => [v.size, v.quantityAvailable] as const));
  const hrefFor = (size: string) =>
    `/pieces/${input.handle}?size=${encodeURIComponent(size)}`;

  if (input.state === 'upcoming') {
    return {
      label: ui.drop.sizesLabel,
      comingSoon: ui.display.comingSoon,
      soldOutLine: '',
      chips: sizes.map(({ size }) => ({
        size,
        href: hrefFor(size),
        soldOut: false,
        lastOne: false,
        aria: size,
      })),
    };
  }

  if (input.state === 'sold-out') {
    const allGone =
      input.variants.length === 0 || input.variants.every((v) => v.quantityAvailable <= 0);
    return {
      label: '',
      comingSoon: '',
      soldOutLine: allGone ? ui.drop.soldOutAgain : ui.stock.soldOut,
      chips: [],
    };
  }

  return {
    label: '',
    comingSoon: '',
    soldOutLine: '',
    chips: sizes.map(({ size }) => {
      const qty = qtyBySize.get(size) ?? 0;
      const soldOut = qty <= 0;
      const lastOne = qty === 1;
      return {
        size,
        href: hrefFor(size),
        soldOut,
        lastOne,
        aria: soldOut || lastOne || input.showEditionNumbers ? sizeChipAria(size, qty, input.showEditionNumbers) : size,
      };
    }),
  };
}

/** One-line size copy for cards that still use a summary (category, listings). */
export function sizeSummaryFor(input: SizeSource, includeGone = false): string {
  const sizes = resolvedSizes(input);
  if (!sizes.length) return '';
  if (input.state === 'upcoming') {
    return `${ui.drop.sizesLabel} ${sizes.map((s) => s.size).join(' · ')} · ${ui.display.comingSoon}`;
  }
  if (input.state === 'sold-out') {
    const allGone =
      input.variants.length === 0 || input.variants.every((v) => v.quantityAvailable <= 0);
    return allGone ? ui.drop.soldOutAgain : ui.stock.soldOut;
  }
  if (!input.variants.length) return sizes.map((s) => s.size).join(' · ');
  if (!input.showEditionNumbers) {
    const withStock = input.variants.filter((v) => v.quantityAvailable > 0).map((v) => v.size);
    const gone = input.variants.filter((v) => v.quantityAvailable <= 0).map((v) => v.size);
    if (!withStock.length) return ui.drop.soldOutAgain;
    let line = `${ui.drop.sizesLabel} ${withStock.join(' · ')}`;
    if (includeGone && gone.length) line += ` · ${gone.join(' · ')} ${ui.stock.soldOut.toLowerCase()}`;
    return line;
  }
  return sizeSummary(input.variants, { includeGone });
}
