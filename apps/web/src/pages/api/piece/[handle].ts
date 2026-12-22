import type { APIRoute } from 'astro';
import { loadPiece } from '../../../lib/piece';
import { resolvePhoto, slots } from '../../../lib/sanity/image';
import { isCommerceMock } from '../../../lib/server/env';

export const GET: APIRoute = async ({ params, request }) => {
  const handle = params.handle;
  if (!handle) return new Response(null, { status: 404 });
  const piece = await loadPiece(handle, request.headers.get('cookie'));
  if (!piece) return new Response(null, { status: 404 });

  const local = isCommerceMock() ? `/images/${piece.handle}.jpg` : null;
  const gallery = piece.gallery.map((photo, i) => {
    const resolved = resolvePhoto(photo, slots.gallery);
    const src = local && (i === 0 || i === 1) ? local : resolved?.src || null;
    return {
      src,
      alt: photo?.alt || '',
      position: photo?.position || 'center',
    };
  });

  return new Response(
    JSON.stringify({
      id: piece.id,
      handle: piece.handle,
      title: piece.title,
      displayTitle: piece.displayTitle,
      destinationLine: piece.destinationLine,
      priceLabel: piece.priceLabel,
      upcoming: piece.upcoming,
      soldOut: piece.soldOut,
      stockLine: piece.edition.stockLine,
      stockSubline: piece.stockSubline,
      gallery,
      sizes: piece.sizes,
      destinations: piece.destinations,
      colours: piece.colours,
      preorder: piece.preorder,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    },
  );
};
