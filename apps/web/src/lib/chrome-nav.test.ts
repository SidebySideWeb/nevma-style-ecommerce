import { describe, expect, it } from 'vitest';
import { isHiddenListingHref } from './chrome';

describe('isHiddenListingHref', () => {
  it('hides listing and category URLs and keeps piece pages', () => {
    expect(isHiddenListingHref('/pieces')).toBe(true);
    expect(isHiddenListingHref('/pieces?filter=sold-out')).toBe(true);
    expect(isHiddenListingHref('/categories')).toBe(true);
    expect(isHiddenListingHref('/categories/tees')).toBe(true);
    expect(isHiddenListingHref('/pieces/definition-tee-white')).toBe(false);
    expect(isHiddenListingHref('/drops/style-001')).toBe(false);
  });
});
