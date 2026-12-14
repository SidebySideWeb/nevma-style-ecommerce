import { describe, expect, it, vi } from 'vitest';
import { markPreordersPurchased, processPreorders } from './preorders';
import type { PieceCommerce } from '../../commerce/types';

const piece: PieceCommerce = {
  handle: 'tee',
  published: true,
  price: { amount: '85', currency: 'EUR' },
  editionSize: 5,
  variants: [
    { id: 'gid://M', size: 'M', quantityAvailable: 0, availableForSale: false },
    { id: 'gid://L', size: 'L', quantityAvailable: 2, availableForSale: true },
  ],
};

describe('processPreorders', () => {
  it('emails only sizes in stock, once, and marks notified', async () => {
    const markNotified = vi.fn();
    const sendEmail = vi.fn().mockResolvedValue({});
    const logAlertOnce = vi.fn().mockResolvedValue(true);

    const result = await processPreorders({
      now: new Date('2026-12-01T12:00:00Z'),
      siteUrl: 'https://example.com',
      listWaitingGroups: async () => [
        {
          pieceId: 'p1',
          handle: 'tee',
          title: 'Tee',
          colour: 'Black',
          opensAt: '2020-01-01T00:00:00Z',
          preorders: [
            {
              _id: 'preorder.1',
              email: 'a@ex.com',
              size: 'M',
              pieceTitle: 'Tee',
              colour: 'Black',
              handle: 'tee',
            },
            {
              _id: 'preorder.2',
              email: 'b@ex.com',
              size: 'L',
              pieceTitle: 'Tee',
              colour: 'Black',
              handle: 'tee',
            },
          ],
        },
      ],
      getPiece: async () => piece,
      isUpcoming: () => false,
      logAlertOnce,
      markNotified,
      sendEmail,
      renderAvailable: () => ({ subject: 's', text: 't', html: '<p>t</p>' }),
    });

    expect(result.emailed).toBe(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(markNotified).toHaveBeenCalledWith('preorder.2', expect.any(String));
    expect(logAlertOnce).toHaveBeenCalledWith('preorder-available', 'preorder.2');
  });

  it('skips upcoming pieces', async () => {
    const result = await processPreorders({
      now: new Date(),
      siteUrl: 'https://example.com',
      listWaitingGroups: async () => [
        {
          pieceId: 'p1',
          handle: 'tee',
          title: 'Tee',
          colour: 'Black',
          preorders: [
            {
              _id: 'preorder.1',
              email: 'a@ex.com',
              size: 'L',
              pieceTitle: 'Tee',
              colour: 'Black',
              handle: 'tee',
            },
          ],
        },
      ],
      getPiece: async () => piece,
      isUpcoming: () => true,
      logAlertOnce: async () => true,
      markNotified: async () => undefined,
      sendEmail: async () => ({}),
      renderAvailable: () => ({ subject: 's', text: 't', html: '<p>t</p>' }),
    });
    expect(result.emailed).toBe(0);
    expect(result.skippedUpcoming).toBe(1);
  });
});

describe('markPreordersPurchased', () => {
  it('marks matching waiting/notified once', async () => {
    const markPurchased = vi.fn();
    const n = await markPreordersPurchased(
      [{ email: 'a@ex.com', variantGid: 'gid://L', orderName: '#1001' }],
      {
        now: new Date(),
        findMatching: async () => [{ _id: 'preorder.2' }],
        markPurchased,
      },
    );
    expect(n).toBe(1);
    expect(markPurchased).toHaveBeenCalledWith('preorder.2', expect.any(String), '#1001');
  });
});
