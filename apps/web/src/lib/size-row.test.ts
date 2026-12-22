import { describe, expect, it } from 'vitest';
import { buildSizeRow, sizeSummaryFor } from './size-row';
import { ui } from '../content/ui';

const connect = {
  connectOptions: [{ name: 'Size', values: ['S', 'M', 'L', 'XL'] }],
  connectVariants: [
    { gid: 'gid://1', option1: 'S' },
    { gid: 'gid://2', option1: 'M' },
    { gid: 'gid://3', option1: 'L' },
    { gid: 'gid://4', option1: 'XL' },
  ],
};

describe('buildSizeRow', () => {
  it('upcoming with Connect sizes lists chips and Coming soon', () => {
    const row = buildSizeRow({
      handle: 'hoodie',
      state: 'upcoming',
      variants: [],
      ...connect,
      showEditionNumbers: false,
    });
    expect(row.label).toBe(ui.drop.sizesLabel);
    expect(row.comingSoon).toBe(ui.display.comingSoon);
    expect(row.chips.map((c) => c.size)).toEqual(['S', 'M', 'L', 'XL']);
    expect(row.chips[0]?.href).toBe('/pieces/hoodie?size=S');
    expect(row.soldOutLine).toBe('');
    expect(JSON.stringify(row)).not.toContain('No sizes left');
  });

  it('upcoming with sizeGuide only still lists sizes', () => {
    const row = buildSizeRow({
      handle: 'cap',
      state: 'upcoming',
      variants: [],
      guideSizes: ['OS'],
      showEditionNumbers: false,
    });
    expect(row.chips.map((c) => c.size)).toEqual(['OS']);
    expect(row.comingSoon).toBe(ui.display.comingSoon);
  });

  it('available with mixed stock strikes sold-out sizes and skips counts when numbers are hidden', () => {
    const row = buildSizeRow({
      handle: 'definition-tee-white',
      state: 'available',
      variants: [
        { id: 'S', size: 'S', quantityAvailable: 0 },
        { id: 'M', size: 'M', quantityAvailable: 1 },
        { id: 'L', size: 'L', quantityAvailable: 2 },
        { id: 'XL', size: 'XL', quantityAvailable: 0 },
      ],
      showEditionNumbers: false,
    });
    expect(row.chips.find((c) => c.size === 'S')?.soldOut).toBe(true);
    expect(row.chips.find((c) => c.size === 'S')?.aria).toBe('S, sold out');
    expect(row.chips.find((c) => c.size === 'M')?.aria).toBe('M, last one');
    expect(row.chips.find((c) => c.size === 'L')?.aria).toBe('L');
  });

  it('all sold out keeps the never-again line', () => {
    const row = buildSizeRow({
      handle: 'definition-tee-bone',
      state: 'sold-out',
      variants: [
        { id: 'S', size: 'S', quantityAvailable: 0 },
        { id: 'M', size: 'M', quantityAvailable: 0 },
      ],
      showEditionNumbers: false,
    });
    expect(row.soldOutLine).toBe(ui.drop.soldOutAgain);
    expect(row.chips).toEqual([]);
  });

  it('no size source shows nothing', () => {
    const row = buildSizeRow({
      handle: 'unknown',
      state: 'upcoming',
      variants: [],
      showEditionNumbers: false,
    });
    expect(row.chips).toEqual([]);
    expect(row.label).toBe('');
    expect(row.soldOutLine).toBe('');
  });
});

describe('sizeSummaryFor', () => {
  it('does not say No sizes left for an upcoming piece with Connect sizes', () => {
    const line = sizeSummaryFor({
      handle: 'hoodie',
      state: 'upcoming',
      variants: [],
      ...connect,
      showEditionNumbers: false,
    });
    expect(line).toContain('S · M · L · XL');
    expect(line).not.toContain('No sizes left');
  });
});
