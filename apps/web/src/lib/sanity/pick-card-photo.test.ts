import { describe, expect, it } from 'vitest';
import { pickCardPhoto } from './image';
import type { Photo } from './types';

const withAsset = (label: string): Photo =>
  ({
    alt: label,
    image: { asset: { _id: `image-${label}`, url: `https://cdn.example/${label}.jpg` } },
  }) as Photo;

describe('pickCardPhoto', () => {
  it('skips empty cardPhoto stubs and uses gallery', () => {
    const stub = { _type: 'photo', tone: 'bone' } as Photo;
    const gallery = withAsset('gallery');
    expect(pickCardPhoto(stub, gallery)).toBe(gallery);
  });

  it('prefers cardPhoto when it has an asset', () => {
    const card = withAsset('card');
    const gallery = withAsset('gallery');
    expect(pickCardPhoto(card, gallery)).toBe(card);
  });
});
