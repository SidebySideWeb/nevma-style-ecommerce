import { describe, expect, it } from 'vitest';
import { mergePieceSizes, normaliseSizeLabel, sizesFromConnect } from './sizes';

describe('normaliseSizeLabel', () => {
  it('maps Shopify Default Title and one-size aliases to OS', () => {
    expect(normaliseSizeLabel('Default Title')).toBe('OS');
    expect(normaliseSizeLabel('default title')).toBe('OS');
    expect(normaliseSizeLabel('One Size')).toBe('OS');
    expect(normaliseSizeLabel('OS')).toBe('OS');
    expect(normaliseSizeLabel('XL')).toBe('XL');
  });
});

describe('sizesFromConnect', () => {
  it('reads Size option and skips deleted', () => {
    const sizes = sizesFromConnect(
      [{ name: 'Size', values: ['S', 'M', 'L'] }],
      [
        { gid: 'gid://1', option1: 'S' },
        { gid: 'gid://2', option1: 'M', isDeleted: true },
        { gid: 'gid://3', option1: 'L' },
      ],
    );
    expect(sizes).toEqual([
      { size: 'S', variantId: 'gid://1' },
      { size: 'L', variantId: 'gid://3' },
    ]);
  });

  it('maps Default Title to OS', () => {
    expect(
      sizesFromConnect([], [{ gid: 'gid://1', title: 'Default Title', option1: 'Default Title' }]),
    ).toEqual([{ size: 'OS', variantId: 'gid://1' }]);
  });
});

describe('mergePieceSizes', () => {
  it('prefers storefront then connect then guide', () => {
    expect(
      mergePieceSizes({
        storefront: [{ size: 'M', variantId: 'a' }],
        connect: [{ size: 'L', variantId: 'b' }],
        guide: ['S'],
      }),
    ).toEqual([{ size: 'M', variantId: 'a' }]);

    expect(
      mergePieceSizes({
        storefront: [],
        connect: [{ size: 'L', variantId: 'b' }],
        guide: ['S'],
      }),
    ).toEqual([{ size: 'L', variantId: 'b' }]);

    expect(mergePieceSizes({ storefront: [], connect: [], guide: ['S', 'M'] })).toEqual([
      { size: 'S', variantId: '' },
      { size: 'M', variantId: '' },
    ]);
  });
});
