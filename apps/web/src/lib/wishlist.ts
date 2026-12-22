import { createCommerceProvider } from './commerce/provider';
import { describeEdition } from './commerce/edition';
import { formatSitePrice, formatTimeGmt } from './commerce/format';
import { getDisplayFlags, releaseLabel } from './display';
import type { PieceCommerce } from './commerce/types';
import { fixtureFlagsFromCookie } from './chrome';
import { nowMs } from './now';
import { isCommerceMock } from './server/env';
import { sanityConfigured, sanityFetch } from './sanity/client';
import { photoProjection, wishlistQuery } from './sanity/queries';
import type { Photo } from './sanity/types';
import { hasPhotoImage, pickCardPhoto, TONE_BG } from './sanity/image';
import { ui } from '../content/ui';
import { resolveCustomer, isSignedInFixture } from './account/load';
import { getProfile } from './server/sanity-write';
import { readSession } from './account/auth';

export type WishlistCard = {
  handle: string;
  pieceId: string;
  dropId: string;
  href: string;
  title: string;
  priceLabel: string;
  tag: string;
  tagStyle: string;
  stockLine: string;
  edition: ReturnType<typeof describeEdition>;
  photo: Photo | null;
  toneBg: string;
  objectPosition: string;
  imgFilter: string;
  hasImage: boolean;
  placeholderLabel?: string;
  cta: 'choose' | 'reminder' | 'archive';
  reminderOn: boolean;
};

export type WishlistPageData = {
  signedIn: boolean;
  countLabel: string;
  note: string;
  guestTitle: string;
  guestText: string;
  guestCta: string;
  cards: WishlistCard[];
};

const LOCAL_SRC: Record<string, string> = {
  'definition-tee-white': '/images/definition-tee-white.jpg',
  'wordmark-tee-bone': '/images/wordmark-tee-bone.jpg',
  'definition-tee-bone': '/images/definition-tees-bone.jpg',
};

const LOCAL_POS: Record<string, string> = {
  'definition-tee-white': 'center 42%',
  'definition-tee-bone': 'center 35%',
};

const LOCAL_TONE: Record<string, string> = {
  'definition-tee-white': 'black',
  'definition-tee-bone': 'bone',
};

/** Card shell backgrounds from the design (not Sanity tone tokens). */
const LOCAL_CARD_BG: Record<string, string> = {
  'definition-tee-white': '#000000',
  'definition-tee-bone': '#D9D3C8',
  'suede-cap-sand': '#0B0B0C',
};

const NOTE =
  'Saving a piece doesn’t hold it. We email you if a saved piece is down to its last one.';
const GUEST_TITLE = 'Saved on this device only.';
const GUEST_TEXT =
  'Sign in and your wishlist follows you to your phone and laptop, with last-piece alerts.';
const GUEST_CTA = 'Sign in or create account';

type PieceMeta = {
  pieceId: string;
  dropId: string;
  opensAt?: string;
  photo: Photo | null;
};

function parseGuestList(cookieHeader: string | null): string[] {
  if (!cookieHeader) return [];
  const m = cookieHeader.match(/(?:^|;\s*)ns_wishlist=([^;]*)/);
  if (!m?.[1]) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(m[1])) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return decodeURIComponent(m[1])
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

function localPhoto(handle: string): Photo {
  const src = LOCAL_SRC[handle];
  return {
    alt: '',
    position: LOCAL_POS[handle] || 'center',
    tone: (LOCAL_TONE[handle] || 'black') as NonNullable<Photo>['tone'],
    image: src ? { asset: { url: src } } : null,
  };
}

function availableSizesLine(piece: PieceCommerce): string {
  const sizes = piece.variants.filter((v) => v.quantityAvailable > 0).map((v) => v.size);
  if (!sizes.length) return '';
  if (sizes.length === 1) return sizes[0]!;
  if (sizes.length === 2) return `${sizes[0]} and ${sizes[1]}`;
  return `${sizes.slice(0, -1).join(', ')} and ${sizes[sizes.length - 1]}`;
}

function tagStyle(state: string): string {
  if (state === 'sold-out') return 'background: #D9D3C8; color: #3E3B35';
  if (state === 'upcoming') return 'background: #F5F5F7; color: #000000';
  return 'background: #0B0B0C; color: #F5F5F7';
}

function toneBg(photo: Photo | null, handle: string): string {
  if (LOCAL_CARD_BG[handle]) return LOCAL_CARD_BG[handle]!;
  const t = photo?.tone as keyof typeof TONE_BG | undefined;
  return TONE_BG[t || 'black'] || '#0B0B0C';
}

async function resolveHandles(
  cookieHeader: string | null,
  signedIn: boolean,
): Promise<string[]> {
  if (isCommerceMock()) {
    const provider = createCommerceProvider({
      fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
    });
    return provider.getWishlist();
  }
  if (signedIn) {
    const session = await readSession(cookieHeader);
    if (session?.customerId) {
      const profile = await getProfile(session.customerId);
      const refs = (profile?.wishlist || [])
        .map((w) => w.piece?._ref)
        .filter((x): x is string => Boolean(x));
      if (refs.length) {
        if (sanityConfigured()) {
          try {
            const rows = await sanityFetch<{ handle?: string }[]>(
              `*[_type == "piece" && _id in $ids]{"handle": coalesce(product->store.slug.current, handle.current)}`,
              { ids: refs },
            );
            const handles = rows.map((r) => r.handle).filter((h): h is string => Boolean(h));
            if (handles.length) return handles;
          } catch {
            /* fall through */
          }
        }
      }
    }
  }
  return parseGuestList(cookieHeader);
}

async function loadPieceMeta(handles: string[]): Promise<Map<string, PieceMeta>> {
  const map = new Map<string, PieceMeta>();
  if (!handles.length) return map;

  if (sanityConfigured()) {
    try {
      const rows = await sanityFetch<
        {
          handle?: string;
          pieceId?: string;
          dropId?: string;
          opensAt?: string;
          cardPhoto?: Photo;
          gallery0?: Photo;
        }[]
      >(
        `*[_type == "piece" && coalesce(product->store.slug.current, handle.current) in $handles]{
          "handle": coalesce(product->store.slug.current, handle.current),
          "pieceId": _id,
          "dropId": drop->_id,
          "opensAt": select(
            defined(opensAt) && defined(drop->opensAt) && opensAt > drop->opensAt => opensAt,
            drop->opensAt
          ),
          "cardPhoto": cardPhoto${photoProjection},
          "gallery0": gallery[0]${photoProjection}
        }`,
        { handles },
      );

      for (const r of rows) {
        if (!r.handle) continue;
        let photo = pickCardPhoto(r.cardPhoto, r.gallery0);
        if (isCommerceMock() && LOCAL_SRC[r.handle]) photo = localPhoto(r.handle);
        map.set(r.handle, {
          pieceId: r.pieceId || '',
          dropId: r.dropId || '',
          opensAt: r.opensAt,
          photo,
        });
      }
    } catch {
      /* empty */
    }
  }

  if (isCommerceMock()) {
    for (const h of ['suede-cap-sand', 'signal-overshirt', 'silk-square-70']) {
      if (!map.has(h)) {
        map.set(h, {
          pieceId: `piece-${h}`,
          dropId: '',
          opensAt: '2026-12-04T18:00:00Z',
          photo: localPhoto(h),
        });
      }
    }
  }

  for (const h of handles) {
    if (map.has(h)) continue;
    const photo = localPhoto(h);
    map.set(h, {
      pieceId: '',
      dropId: '',
      photo: hasPhotoImage(photo) ? photo : null,
    });
  }

  return map;
}

export async function loadWishlist(cookieHeader: string | null): Promise<WishlistPageData> {
  const customer = await resolveCustomer(cookieHeader);
  const signedIn = Boolean(customer) || isSignedInFixture(cookieHeader);

  type Raw = {
    shop?: {
      wishlist?: {
        title?: string;
        note?: string;
        guestTitle?: string;
        guestText?: string;
        guestCta?: string;
      };
    };
  };
  let raw: Raw | null = null;
  if (sanityConfigured()) {
    try {
      raw = await sanityFetch<Raw>(wishlistQuery);
    } catch {
      raw = null;
    }
  }

  const handles = await resolveHandles(cookieHeader, signedIn);
  const provider = createCommerceProvider({
    fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
  });
  const pieces = await provider.getPieces(handles);
  const byHandle = new Map(pieces.map((p) => [p.handle, p]));
  const now = nowMs();
  const flags = await getDisplayFlags();
  const metaByHandle = await loadPieceMeta(handles);

  const cards: WishlistCard[] = [];
  for (const handle of handles) {
    const piece = byHandle.get(handle);
    if (!piece) continue;
    const meta = metaByHandle.get(handle);
    const opensAt = meta?.opensAt;
    const edition = describeEdition(piece, opensAt, now, flags.showEditionNumbers);
    const photo = meta?.photo || null;
    const hasImage = hasPhotoImage(photo);
    let priceLabel = piece.price ? formatSitePrice(piece.price.amount) : '';
    let stockLine: string;
    let cta: WishlistCard['cta'];
    let tag = edition.cardTag;
    let reminderOn = false;

    if (edition.state === 'upcoming') {
      priceLabel = releaseLabel(opensAt, flags, now, 'dayMonth');
      stockLine = flags.showDropDates
        ? edition.size != null && flags.showEditionNumbers
          ? `Edition of ${edition.size} · opens ${formatTimeGmt(opensAt || now)} GMT`
          : `Opens ${formatTimeGmt(opensAt || now)} GMT`
        : ui.display.comingSoon;
      tag = flags.showEditionNumbers ? ui.stock.coming : ui.display.comingSoon;
      cta = 'reminder';
      reminderOn = true;
    } else if (edition.state === 'sold-out') {
      stockLine = edition.meterLine;
      cta = 'archive';
    } else {
      const sizes = availableSizesLine(piece);
      stockLine = sizes ? `${edition.stockLine} · ${sizes}` : edition.stockLine;
      cta = 'choose';
      tag = edition.cardTag;
    }

    cards.push({
      handle,
      pieceId: meta?.pieceId || '',
      dropId: meta?.dropId || '',
      href: `/pieces/${handle}`,
      title: piece.title || handle,
      priceLabel,
      tag,
      tagStyle: tagStyle(edition.state),
      stockLine,
      edition,
      photo: hasImage ? photo : null,
      toneBg: toneBg(photo, handle),
      objectPosition: photo?.position || 'center',
      imgFilter: edition.state === 'sold-out' ? 'grayscale(1) contrast(0.9)' : 'none',
      hasImage,
      placeholderLabel: hasImage ? undefined : `[Photo · ${piece.title || handle}]`,
      cta,
      reminderOn,
    });
  }

  const n = cards.length;
  return {
    signedIn,
    countLabel: `${n} ${n === 1 ? 'piece' : 'pieces'} saved`,
    note: raw?.shop?.wishlist?.note || NOTE,
    guestTitle: raw?.shop?.wishlist?.guestTitle || GUEST_TITLE,
    guestText: raw?.shop?.wishlist?.guestText || GUEST_TEXT,
    guestCta: raw?.shop?.wishlist?.guestCta || GUEST_CTA,
    cards,
  };
}
