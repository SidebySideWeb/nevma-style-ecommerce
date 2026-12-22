import { describe, expect, it } from 'vitest';
import {
  cardTag,
  describeEdition,
  dropTotals,
  editionSizeOf,
  editionState,
  effectiveOpensAt,
  leftCount,
  meter,
  meterLine,
  mergeEditionSize,
  dropStockLine,
  shortLine,
  sizeChipAria,
  sizeNote,
  sizeSummary,
  soldOutDetail,
  stockLine,
} from './edition';
import type { PieceCommerce } from './types';

const white: PieceCommerce = {
  handle: 'definition-tee-white',
  published: true,
  price: { amount: '85.00', currency: 'EUR' },
  editionSize: 5,
  variants: [
    { id: 'S', size: 'S', quantityAvailable: 0, availableForSale: false },
    { id: 'M', size: 'M', quantityAvailable: 1, availableForSale: true },
    { id: 'L', size: 'L', quantityAvailable: 2, availableForSale: true },
    { id: 'XL', size: 'XL', quantityAvailable: 0, availableForSale: false },
  ],
};

describe('edition states and copy', () => {
  it('counts left stock', () => {
    expect(leftCount(white.variants)).toBe(3);
  });

  it('editionSizeOf never invents 5', () => {
    expect(editionSizeOf({})).toBeNull();
    expect(editionSizeOf({ editionSize: null })).toBeNull();
    expect(editionSizeOf({ editionSize: 0 })).toBeNull();
    expect(editionSizeOf({ editionSize: 13 })).toBe(13);
    expect(mergeEditionSize(10, 5)).toBe(10);
    expect(mergeEditionSize(null, 7)).toBe(7);
    expect(mergeEditionSize(undefined, null)).toBeNull();
  });

  it('effectiveOpensAt: empty, earlier, later', () => {
    expect(effectiveOpensAt(null, '2026-10-02T17:00:00Z')).toBe('2026-10-02T17:00:00Z');
    expect(effectiveOpensAt('2026-11-15T18:00:00Z', '2026-10-02T17:00:00Z')).toBe(
      '2026-11-15T18:00:00Z',
    );
  });

  it('future opensAt stays upcoming even with zero stock', () => {
    expect(
      editionState({
        published: true,
        variants: white.variants.map((v) => ({ ...v, quantityAvailable: 0 })),
        opensAt: '2027-02-15T18:00:00Z',
        now: Date.parse('2026-12-11T12:00:00Z'),
      }),
    ).toBe('upcoming');
  });

  it('derives upcoming / available / last-piece / sold-out', () => {
    expect(
      editionState({ published: false, variants: white.variants, now: Date.parse('2026-10-23T13:00:00Z') }),
    ).toBe('upcoming');
    expect(editionState({ published: true, variants: white.variants })).toBe('available');
    expect(
      editionState({
        published: true,
        variants: white.variants.map((v) => ({
          ...v,
          quantityAvailable: v.size === 'L' ? 1 : 0,
        })),
      }),
    ).toBe('last-piece');
    expect(
      editionState({
        published: true,
        variants: white.variants.map((v) => ({ ...v, quantityAvailable: 0 })),
      }),
    ).toBe('sold-out');
  });

  it('meter hides when size is null or too large', () => {
    expect(meter('available', 3, null)).toEqual({ filled: 0, total: 0, dashed: false });
    expect(meter('available', 3, 250).total).toBe(0);
    expect(meter('available', 3, 5)).toEqual({ filled: 3, total: 5, dashed: false });
  });

  it('stock lines omit numbers when size is empty', () => {
    expect(stockLine('upcoming', 0, null)).toBe('');
    expect(stockLine('upcoming', 0, 8)).toBe('Edition of 8');
    expect(stockLine('available', 3, null)).toBe('');
    expect(stockLine('available', 3, 10)).toBe('3 of 10 left');
    expect(stockLine('last-piece', 1, 5)).toBe('Last piece of five');
    expect(stockLine('last-piece', 1, 13)).toBe('Last piece of 13');
    expect(stockLine('last-piece', 1, null)).toBe('Last piece');
    expect(shortLine('upcoming', 0, null)).toBe('Coming');
    expect(stockLine('upcoming', 0, 5, false)).toBe('Coming soon');
    expect(shortLine('upcoming', 0, 5, false)).toBe('Coming soon');
    expect(dropStockLine('upcoming', 0, 5, false)).toBe('Coming soon');
    expect(meterLine('sold-out', 0, 7)).toBe('All 7 have found a home');
    expect(meterLine('sold-out', 0, null)).toBe('This piece has found a home');
    expect(soldOutDetail(7)).toBe('All 7 have found a home. This piece will not be made again.');
    expect(soldOutDetail(null)).toBe('This piece has found a home. It will not be made again.');
    expect(cardTag('available', 3, 5)).toBe('3 of 5 left');
  });

  it('size chip aria and size notes', () => {
    expect(sizeChipAria('S', 0)).toBe('S, sold out');
    expect(sizeNote('L', 2)).toBe('L · 2 left in this size');
  });

  it('size summaries', () => {
    expect(sizeSummary(white.variants, { includeGone: true })).toBe(
      'Available in M (1) and L (2). S and XL are gone.',
    );
  });

  it('drop totals label uses inventory; capacity only when every piece has a size', () => {
    expect(
      dropTotals([
        { left: 3, editionSize: 5 },
        { left: 1, editionSize: 5 },
        { left: 0, editionSize: 5 },
      ]).label,
    ).toBe('4 of 15');
    expect(dropTotals([{ left: 12, editionSize: null }]).label).toBe('12');
  });

  it('describeEdition bundles the white tee fixture', () => {
    const d = describeEdition(white);
    expect(d.state).toBe('available');
    expect(d.left).toBe(3);
    expect(d.stockLine).toBe('3 of 5 left');
    expect(d.showMeter).toBe(true);
  });
});
