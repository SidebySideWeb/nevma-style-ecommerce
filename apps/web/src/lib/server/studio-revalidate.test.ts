import { describe, expect, it } from 'vitest';
import {
  delayStudioRevalidate,
  mergePaths,
  readyToFlush,
  STUDIO_REVALIDATE_DELAY_MS,
} from './studio-revalidate';

describe('studio revalidate delay', () => {
  it('delays editorial Studio types and keeps Shopify sync immediate', () => {
    expect(delayStudioRevalidate('siteSettings')).toBe(true);
    expect(delayStudioRevalidate('piece')).toBe(true);
    expect(delayStudioRevalidate('homePage')).toBe(true);
    expect(delayStudioRevalidate('product')).toBe(false);
    expect(delayStudioRevalidate('collection')).toBe(false);
  });

  it('waits five minutes after the last change', () => {
    const changed = Date.parse('2026-12-23T20:00:00Z');
    expect(readyToFlush('2026-12-23T20:00:00Z', changed + STUDIO_REVALIDATE_DELAY_MS - 1)).toBe(
      false,
    );
    expect(readyToFlush('2026-12-23T20:00:00Z', changed + STUDIO_REVALIDATE_DELAY_MS)).toBe(true);
    expect(readyToFlush(undefined, changed + STUDIO_REVALIDATE_DELAY_MS)).toBe(false);
  });

  it('unions paths from several Studio saves', () => {
    expect(mergePaths(['/', '/story'], ['/story', '/client-care/contact'])).toEqual([
      '/',
      '/story',
      '/client-care/contact',
    ]);
  });
});
