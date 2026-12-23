import { describe, expect, it } from 'vitest';
import { FULL_SITE_PATHS, pathsForSanityDoc, revalidateOrigins } from './revalidate';

describe('revalidateOrigins', () => {
  it('purges both production hosts and leaves other origins alone', () => {
    expect(revalidateOrigins('https://nevma-style.vercel.app')).toEqual([
      'https://nevma-style.vercel.app',
      'https://style.nevma.co.uk',
    ]);
    expect(revalidateOrigins('https://style.nevma.co.uk')).toEqual([
      'https://style.nevma.co.uk',
      'https://nevma-style.vercel.app',
    ]);
    expect(revalidateOrigins('http://localhost:4321')).toEqual(['http://localhost:4321']);
  });
});

describe('pathsForSanityDoc', () => {
  it('honours explicit paths', async () => {
    await expect(pathsForSanityDoc({ paths: ['/a', '/b'] })).resolves.toEqual(['/a', '/b']);
  });

  it('maps singletons to the full site set', async () => {
    const paths = await pathsForSanityDoc({ _type: 'homePage', _id: 'homePage' });
    expect(paths).toEqual(FULL_SITE_PATHS);
  });

  it('maps piece / drop / category / info by slug', async () => {
    expect(await pathsForSanityDoc({ _type: 'piece', slug: 'cap' })).toEqual(
      expect.arrayContaining(['/pieces/cap', '/pieces', '/']),
    );
    expect(await pathsForSanityDoc({ _type: 'drop', slug: 'style-001' })).toEqual(
      expect.arrayContaining(['/drops/style-001', '/', '/pieces']),
    );
    expect(await pathsForSanityDoc({ _type: 'category', slug: 'tees' })).toEqual([
      '/categories/tees',
      '/pieces',
      '/',
    ]);
    expect(await pathsForSanityDoc({ _type: 'infoPage', slug: 'privacy' })).toEqual([
      '/client-care/privacy',
      '/legal/privacy',
    ]);
    expect(await pathsForSanityDoc({ _type: 'cookieScan', _id: 'cookieScan' })).toEqual(['/legal/cookies']);
  });

  it('ignores private Sanity types', async () => {
    expect(await pathsForSanityDoc({ _type: 'formSubmission', _id: 'x' })).toEqual([]);
    expect(await pathsForSanityDoc({ _type: 'siteRevalidate', _id: 'siteRevalidate.pending' })).toEqual(
      [],
    );
  });
});
