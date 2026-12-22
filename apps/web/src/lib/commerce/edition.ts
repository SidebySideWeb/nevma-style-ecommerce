import { ui } from '../../content/ui';
import type { EditionState, PieceCommerce, PieceVariant } from './types';

export type EditionInput = {
  published: boolean;
  /** Total colourway size from Sanity (or Shopify). Null/undefined = hide edition counts. */
  editionSize?: number | null;
  variants: Pick<PieceVariant, 'quantityAvailable'>[];
  /** Effective opensAt ISO string (piece or drop). If in the future, state is upcoming. */
  opensAt?: string | null;
  now?: number | Date;
};

function asMs(now?: number | Date): number {
  if (now == null) return Date.now();
  return typeof now === 'number' ? now : now.getTime();
}

/**
 * A piece opens with its drop unless it has its own later date.
 * Earlier-or-equal piece dates are ignored (a piece can never open before its drop).
 */
export function effectiveOpensAt(
  pieceOpensAt?: string | null,
  dropOpensAt?: string | null,
): string | undefined {
  const drop = dropOpensAt?.trim() || '';
  const piece = pieceOpensAt?.trim() || '';
  if (!piece) return drop || undefined;
  if (!drop) return piece;
  const pieceMs = Date.parse(piece);
  const dropMs = Date.parse(drop);
  if (Number.isNaN(pieceMs)) return drop;
  if (Number.isNaN(dropMs)) return piece;
  return pieceMs > dropMs ? piece : drop;
}

export function leftCount(variants: Pick<PieceVariant, 'quantityAvailable'>[]): number {
  return Math.max(
    0,
    variants.reduce((sum, v) => sum + Math.max(0, v.quantityAvailable || 0), 0),
  );
}

/** Positive edition size only — no default of 5. */
export function editionSizeOf(
  piece: { editionSize?: number | null } | null | undefined,
): number | null {
  const n = piece?.editionSize;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

/** Prefer Sanity editionSize when set; else commerce; never invent 5. */
export function mergeEditionSize(
  sanity: number | null | undefined,
  commerce: number | null | undefined,
): number | null {
  return editionSizeOf({ editionSize: sanity }) ?? editionSizeOf({ editionSize: commerce });
}

export function editionState(input: EditionInput): EditionState {
  const now = asMs(input.now);
  if (!input.published) return 'upcoming';
  if (input.opensAt) {
    const open = Date.parse(input.opensAt);
    if (!Number.isNaN(open) && open > now) return 'upcoming';
  }
  const left = leftCount(input.variants);
  if (left <= 0) return 'sold-out';
  if (left === 1) return 'last-piece';
  return 'available';
}

export function editionStateFromPiece(
  piece: PieceCommerce,
  opensAt?: string | null,
  now?: number | Date,
): EditionState {
  return editionState({
    published: piece.published,
    editionSize: piece.editionSize,
    variants: piece.variants,
    opensAt,
    now,
  });
}

/** Meter pips. total 0 = hide the meter in UI (no size, or size too large to pip). */
export function meter(
  state: EditionState,
  left: number,
  size: number | null,
): { filled: number; total: number; dashed: boolean } {
  if (size == null || size <= 0 || size > 20) {
    return { filled: 0, total: 0, dashed: false };
  }
  if (state === 'upcoming') return { filled: size, total: size, dashed: true };
  if (state === 'sold-out') return { filled: 0, total: size, dashed: false };
  if (state === 'last-piece') return { filled: 1, total: size, dashed: false };
  return { filled: Math.min(left, size), total: size, dashed: false };
}

export function cardTag(
  state: EditionState,
  left: number,
  size: number | null,
  showNumbers = true,
): string {
  return shortLine(state, left, size, showNumbers);
}

function stateOnlyLine(state: EditionState): string {
  switch (state) {
    case 'upcoming':
      return ui.display.comingSoon;
    case 'last-piece':
      return 'Last one';
    case 'sold-out':
      return 'Sold out';
    default:
      return 'Available';
  }
}

export function stockLine(
  state: EditionState,
  left: number,
  size: number | null,
  showNumbers = true,
): string {
  if (!showNumbers) return stateOnlyLine(state);
  switch (state) {
    case 'upcoming':
      return size != null ? `Edition of ${size}` : '';
    case 'last-piece':
      return size == null ? 'Last piece' : size === 5 ? 'Last piece of five' : `Last piece of ${size}`;
    case 'sold-out':
      return 'Sold out';
    default:
      return size != null ? `${left} of ${size} left` : '';
  }
}

export function dropStockLine(
  state: EditionState,
  left: number,
  size: number | null,
  showNumbers = true,
): string {
  if (state === 'sold-out') return showNumbers ? 'Sold out · in the archive' : 'Sold out';
  return stockLine(state, left, size, showNumbers);
}

export function shortLine(
  state: EditionState,
  left: number,
  size: number | null,
  showNumbers = true,
): string {
  if (!showNumbers) return stateOnlyLine(state);
  switch (state) {
    case 'upcoming':
      return size != null ? `Edition of ${size} · coming` : 'Coming';
    case 'last-piece':
      return 'Last piece';
    case 'sold-out':
      return 'Sold out';
    default:
      return size != null ? `${left} of ${size} left` : '';
  }
}

export function meterLine(
  state: EditionState,
  left: number,
  size: number | null,
  showNumbers = true,
): string {
  if (!showNumbers) return stateOnlyLine(state);
  if (state === 'sold-out') {
    return size != null ? `All ${size} have found a home` : 'This piece has found a home';
  }
  return stockLine(state, left, size, true);
}

export function soldOutDetail(size: number | null = null, showNumbers = true): string {
  if (!showNumbers) return 'Sold out. This piece will not be made again.';
  return size != null
    ? `All ${size} have found a home. This piece will not be made again.`
    : 'This piece has found a home. It will not be made again.';
}

export function sizeChipAria(
  size: string,
  quantityAvailable: number,
  showNumbers = true,
): string {
  if (quantityAvailable <= 0) return `${size}, sold out`;
  if (quantityAvailable === 1) return `${size}, last one`;
  if (!showNumbers) return size;
  return `${size}, ${quantityAvailable} left`;
}

export function sizeNote(
  chosen: string | null | undefined,
  quantityAvailable?: number,
  showNumbers = true,
): string {
  if (!chosen) return 'Crossed-out sizes are sold out.';
  const qty = quantityAvailable ?? 0;
  if (qty === 1) return `${chosen} · the last one in this size`;
  if (!showNumbers) return chosen;
  return `${chosen} · ${qty} left in this size`;
}

function joinAnd(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0]!;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function sizeSummary(
  variants: Pick<PieceVariant, 'size' | 'quantityAvailable'>[],
  opts: { includeGone?: boolean } = {},
): string {
  const withStock = variants.filter((v) => v.quantityAvailable > 0);
  const gone = variants.filter((v) => v.quantityAvailable <= 0);
  const left = withStock.reduce((s, v) => s + v.quantityAvailable, 0);

  if (left <= 0) return 'No sizes left. This piece will not be made again.';
  if (left === 1) {
    const only = withStock[0]!;
    return `Last piece: size ${only.size}.`;
  }

  const available = joinAnd(withStock.map((v) => `${v.size} (${v.quantityAvailable})`));
  let line = `Available in ${available}.`;
  if (opts.includeGone && gone.length) {
    line += ` ${joinAnd(gone.map((v) => v.size))} are gone.`;
  }
  return line;
}

/** Drop/home left counter: sum of live inventory only (no invented capacity). */
export function dropTotals(
  pieces: { left: number; editionSize?: number | null }[],
): { left: number; capacity: number; label: string } {
  const left = pieces.reduce((s, p) => s + Math.max(0, p.left), 0);
  const sizes = pieces.map((p) => editionSizeOf(p)).filter((n): n is number => n != null);
  const capacity = sizes.length === pieces.length && pieces.length > 0
    ? sizes.reduce((s, n) => s + n, 0)
    : 0;
  const label = capacity > 0 ? `${left} of ${capacity}` : String(left);
  return { left, capacity, label };
}

export type EditionView = ReturnType<typeof describeEdition>;

/** Convenience: compute left + state + copy for one piece. */
export function describeEdition(
  piece: PieceCommerce,
  opensAt?: string | null,
  now?: number | Date,
  showNumbers = true,
) {
  const size = editionSizeOf(piece);
  const left = leftCount(piece.variants);
  const state = editionStateFromPiece(piece, opensAt, now);
  const showMeter = showNumbers && size != null && size > 0 && size <= 20;
  return {
    state,
    left,
    size,
    showMeter,
    meter: showMeter ? meter(state, left, size) : { filled: 0, total: 0, dashed: false },
    cardTag: cardTag(state, left, size, showNumbers),
    stockLine: stockLine(state, left, size, showNumbers),
    dropStockLine: dropStockLine(state, left, size, showNumbers),
    shortLine: shortLine(state, left, size, showNumbers),
    meterLine: meterLine(state, left, size, showNumbers),
    soldOutDetail: soldOutDetail(size, showNumbers),
  };
}
