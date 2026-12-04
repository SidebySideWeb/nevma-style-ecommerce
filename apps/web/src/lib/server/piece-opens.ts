import fixtureData from '../../../fixtures/commerce.json' with { type: 'json' };
import { fixtureFlagsFromCookie } from '../chrome';
import { sanityConfigured, sanityFetch } from '../sanity/client';
import { isCommerceMock } from './env';

/** GROQ that returns the piece's effective open date (later piece date or drop). */
export const pieceEffectiveOpensAtQuery = `*[
  _type == "piece" &&
  coalesce(product->store.slug.current, handle.current) == $handle
][0]{
  "opensAt": select(
    defined(opensAt) && defined(drop->opensAt) && opensAt > drop->opensAt => opensAt,
    drop->opensAt
  )
}.opensAt`;

function fixtureOpensAt(handle: string, cookieHeader: string | null): string | null {
  const product = fixtureData.products.find((p) => p.handle === handle) as
    | { handle: string; opensAt?: string | null }
    | undefined;
  if (!product?.opensAt) return null;
  const flags = new Set(
    (fixtureFlagsFromCookie(cookieHeader) || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  // Flag flips a scheduled fixture piece to already open (for cart/checkout tests).
  if (flags.has('piece-opens-past') || flags.has(`opens-past:${handle}`)) {
    return '2020-01-01T00:00:00Z';
  }
  return product.opensAt;
}

/** Effective opensAt for a Shopify handle, or null if unknown. */
export async function lookupEffectiveOpensAt(
  handle: string,
  cookieHeader: string | null = null,
): Promise<string | null> {
  if (!handle) return null;
  if (isCommerceMock()) {
    return fixtureOpensAt(handle, cookieHeader);
  }
  if (!sanityConfigured()) return null;
  try {
    const opensAt = await sanityFetch<string | null>(pieceEffectiveOpensAtQuery, { handle });
    return opensAt || null;
  } catch {
    return null;
  }
}

/** True when the piece must not be sold yet. */
export async function pieceNotYetOpen(
  handle: string,
  cookieHeader: string | null = null,
  now = Date.now(),
): Promise<boolean> {
  const opensAt = await lookupEffectiveOpensAt(handle, cookieHeader);
  if (!opensAt) return false;
  const ms = Date.parse(opensAt);
  return !Number.isNaN(ms) && ms > now;
}
