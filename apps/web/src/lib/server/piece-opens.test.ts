import { afterEach, describe, expect, it } from 'vitest';
import { pieceNotYetOpen } from './piece-opens';

describe('piece open schedule guard', () => {
  const prev = process.env.COMMERCE_MOCK;

  afterEach(() => {
    if (prev === undefined) delete process.env.COMMERCE_MOCK;
    else process.env.COMMERCE_MOCK = prev;
  });

  it('refuses a fixture piece whose opensAt is still in the future', async () => {
    process.env.COMMERCE_MOCK = '1';
    await expect(
      pieceNotYetOpen('definition-tee-bone', null, Date.parse('2026-10-23T13:00:00Z')),
    ).resolves.toBe(true);
  });

  it('allows the same piece when the piece-opens-past fixture flag is set', async () => {
    process.env.COMMERCE_MOCK = '1';
    await expect(
      pieceNotYetOpen(
        'definition-tee-bone',
        'nv_fixture=piece-opens-past',
        Date.parse('2026-10-23T13:00:00Z'),
      ),
    ).resolves.toBe(false);
  });

  it('allows pieces without a fixture opensAt', async () => {
    process.env.COMMERCE_MOCK = '1';
    await expect(
      pieceNotYetOpen('definition-tee-white', null, Date.parse('2026-10-23T13:00:00Z')),
    ).resolves.toBe(false);
  });
});
