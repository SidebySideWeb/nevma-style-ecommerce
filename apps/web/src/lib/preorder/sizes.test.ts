import { describe, expect, it } from 'vitest';
import { mergePieceSizes, sizesFromConnect } from './sizes';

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
