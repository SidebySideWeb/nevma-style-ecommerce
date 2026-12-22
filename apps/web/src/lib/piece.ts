import { createCommerceProvider } from './commerce/provider';
import {
  describeEdition,
  mergeEditionSize,
  shortLine,
  sizeChipAria,
  sizeNote,
  soldOutDetail,
} from './commerce/edition';
import {
  countdownParts,
  formatOpensDayTime,
  formatSitePrice,
  formatTimeGmt,
} from './commerce/format';
import {
  getDisplayFlags,
  priceRevealedCopy,
  releaseLabel,
  type DisplayFlags,
} from './display';
import type { EditionState, PieceCommerce, PieceVariant } from './commerce/types';
import { fixtureFlagsFromCookie, isHiddenListingHref } from './chrome';
import { nowMs } from './now';
import { sanityConfigured, sanityFetch } from './sanity/client';
import { pieceQuery } from './sanity/queries';
import { hasPhotoImage, pickCardPhoto, TONE_BG } from './sanity/image';
import type { Photo, ProductText } from './sanity/types';
import { resolveCare, resolveEditionText } from './sanity/product-text';
import { ui } from '../content/ui';
import { mergePieceSizes, sizesFromConnect } from './preorder/sizes';
import {
  destinationChipLabel,
  fillRelatedRow,
  pickListingPiece,
  sortByDestination,
  type GroupMember,
  type RelatedPiece,
} from './piece-groups';

export type PieceSizeChip = {
  size: string;
  variantId: string;
  qty: number;
  soldOut: boolean;
  aria: string;
  lastOne: boolean;
};

export type PieceColourSwatch = {
  colour: string;
  swatch: string;
  href: string;
  current: boolean;
  soldOut: boolean;
  aria: string;
};

export type PieceDestinationChip = {
  handle: string;
  href: string;
  label: string;
  current: boolean;
  soldOut: boolean;
  upcoming: boolean;
  aria: string;
};

export type WearWithCard = {
  title: string;
  href: string;
  photo: Photo | null;
  toneBg: string;
  left: string;
  right: string;
  placeholderLabel?: string;
};

export type PiecePageData = {
  id: string;
  title: string;
  displayTitle: string;
  destinationLine: string;
  destinations: PieceDestinationChip[];
  groupTitle: string;
  groupMembers: {
    handle: string;
    title: string;
    destination: string;
    state: EditionState;
    priceAmount: string | null;
    priceCurrency: string | null;
    reference: string;
  }[];
  handle: string;
  colour: string;
  reference: string;
  eyebrow: string;
  priceLabel: string;
  /** Raw commerce price for JSON-LD (null when unknown). */
  priceAmount: string | null;
  priceCurrency: string | null;
  state: EditionState;
  upcoming: boolean;
  soldOut: boolean;
  edition: ReturnType<typeof describeEdition>;
  stockSubline: string;
  gallery: Photo[];
  sizes: PieceSizeChip[];
  colours: PieceColourSwatch[];
  sizeNoteDefault: string;
  buyNotes: [string, string];
  lead: string;
  body: string;
  facts: string[];
  care: ProductText;
  sizeFit: ProductText;
  sizeGuide: {
    unit: string;
    sizes: string[];
    rows: { label: string; values: string[] }[];
  } | null;
  deliveryText: string;
  editionText: ProductText;
  paymentText: string;
  film: {
    eyebrow: string;
    title: string;
    text: string;
    caption: string;
    poster: Photo | null;
    videoUrl: string | null;
    captionsUrl: string | null;
  };
  wearWith: null | {
    photo: Photo | null;
    cards: WearWithCard[];
  };
  keepExploring: { label: string; href: string; photo: Photo | null }[];
  services: {
    title: string;
    text: string;
    link: { label: string; href: string } | null;
  }[];
  notify: null | {
    label: string;
    button: string;
    dropId?: string;
    pieceId?: string;
    success: string;
  };
  /** Upcoming only: size reservation (no payment). Replaces notify on the PDP. */
  preorder: null | {
    pieceId: string;
    handle: string;
    pieceTitle: string;
    colour: string;
    reference: string;
    dropId?: string;
    dropCode: string;
    sizes: { size: string; variantId: string }[];
  };
  countdown: null | {
    opensAtMs: number;
    aria: string;
    days: string;
    hours: string;
    minutes: string;
    time: string;
  };
  comingSoonHold: boolean;
  showFilm: boolean;
  showEditionNumbers: boolean;
  drawerNoteTemplate: string;
  dropCode: string;
  dropName: string;
  dropSlug: string;
  opensAt: string;
  seo: {
    title?: string;
    description?: string;
    noindex?: boolean;
    image?: { asset?: { _id?: string; url?: string } | null } | null;
  };
};

type RawPiece = {
  _id?: string;
  title?: string;
  handle?: string;
  number?: number;
  colour?: string;
  category?: { name?: string; slug?: string } | null;
  swatch?: string;
  destination?: string;
  groupId?: string;
  groupTitle?: string;
  featuredHandle?: string;
  groupMembers?: {
    _id?: string;
    title?: string;
    destination?: string;
    number?: number;
    colour?: string;
    handle?: string;
    shopify?: { status?: string; isDeleted?: boolean };
    opensAt?: string;
    editionSize?: number | null;
  }[] | null;
  reference?: string;
  lead?: string;
  body?: string;
  facts?: string[] | null;
  care?: string;
  careText?: ProductText;
  sizeFitText?: ProductText;
  editionText?: ProductText | string;
  editionSize?: number | null;
  sizeGuide?: {
    unit?: string;
    sizes?: string[];
    rows?: { label?: string; values?: string[] }[];
  } | null;
  gallery?: Photo[] | null;
  otherColours?: {
    title?: string;
    handle?: string;
    swatch?: string;
    colour?: string;
    phase1State?: string;
    editionSize?: number | null;
    destination?: string;
    groupId?: string;
    featuredHandle?: string;
  }[] | null;
  film?: {
    eyebrow?: string;
    title?: string;
    text?: string;
    caption?: string;
    poster?: Photo;
    videoUrl?: string;
    captionsUrl?: string;
  } | null;
  /** Effective open date from GROQ (piece later date or drop). */
  opensAt?: string;
  wearWith?: {
    photo?: Photo;
    pieces?: {
      title?: string;
      handle?: string;
      destination?: string;
      groupId?: string;
      groupTitle?: string;
      featuredHandle?: string;
      editionSize?: number | null;
      opensAt?: string;
      drop?: { code?: string; opensAt?: string };
      gallery0?: Photo;
      cardPhoto?: Photo;
      phase1State?: string;
    }[] | null;
  } | null;
  drop?: {
    code?: string;
    name?: string;
    slug?: string;
    opensAt?: string;
    showCountdown?: boolean;
    _id?: string;
  } | null;
  seo?: {
    title?: string;
    description?: string;
    noindex?: boolean;
    image?: { asset?: { _id?: string; url?: string } | null } | null;
  };
  connectSizes?: {
    options?: { name?: string; values?: string[] }[] | null;
    variants?: {
      gid?: string;
      title?: string;
      option1?: string;
      option2?: string;
      option3?: string;
      isDeleted?: boolean;
    }[] | null;
  } | null;
};

type RawBundle = {
  piece?: RawPiece | null;
  defaults?: {
    pieceDefaults?: {
      editionText?: ProductText | string;
      deliveryText?: string;
      paymentText?: string;
      buyNote?: string;
      deliveryLine?: string;
      keepExploring?: { label?: string; href?: string; photo?: Photo }[] | null;
      filmDefault?: {
        eyebrow?: string;
        title?: string;
        text?: string;
        caption?: string;
        poster?: Photo;
        videoUrl?: string;
        captionsUrl?: string;
      } | null;
    };
    notify?: { pieceDone?: string };
    services?: {
      title?: string;
      text?: string;
      link?: { label?: string; href?: string } | null;
    }[] | null;
  };
  shop?: { bag?: { drawerNote?: string } };
  pool?: {
    handle?: string;
    destination?: string;
    colour?: string;
    groupId?: string;
    groupTitle?: string;
    number?: number;
    featuredHandle?: string;
    isDeleted?: boolean;
    title?: string;
    category?: string;
    editionSize?: number | null;
    opensAt?: string;
    drop?: { code?: string; slug?: string; opensAt?: string };
    gallery0?: Photo;
    cardPhoto?: Photo;
    phase1State?: string;
    shopify?: { status?: string; isDeleted?: boolean; gid?: string };
  }[] | null;
  nextDrop?: {
    _id?: string;
    code?: string;
    name?: string;
    slug?: string;
    opensAt?: string;
  } | null;
};

function toneBg(photo: Photo | undefined | null): string {
  const t = photo?.tone;
  return (t && TONE_BG[t as keyof typeof TONE_BG]) || TONE_BG.bone;
}

function wearTitle(title: string, dropCode: string | undefined, upcoming: boolean): string {
  if (!upcoming || !dropCode) return title;
  const base = title.split('·')[0]?.trim() || title;
  return `${base} · ${dropCode}`;
}

function mapWearCards(
  raw: NonNullable<RawPiece['wearWith']>['pieces'],
  commerce: Map<string, PieceCommerce>,
  now: number,
  flags: DisplayFlags,
): WearWithCard[] {
  return (raw || [])
    .filter((p) => p.handle && p.title)
    .map((p) => {
      const handle = p.handle!;
      const base =
        commerce.get(handle) ||
        ({
          handle,
          published: false,
          price: null,
          editionSize: null,
          variants: [],
        } satisfies PieceCommerce);
      const c: PieceCommerce = {
        ...base,
        editionSize: mergeEditionSize(p.editionSize, base.editionSize),
      };
      const opensAt = p.opensAt || p.drop?.opensAt;
      const edition = describeEdition(c, opensAt, now, flags.showEditionNumbers);
      const upcoming = edition.state === 'upcoming';
      const photo = pickCardPhoto(p.cardPhoto, p.gallery0);
      const hasImg = hasPhotoImage(photo);
      const baseName = p.title!.split('·')[0]?.trim() || p.title!;
      return {
        title: wearTitle(p.title!, p.drop?.code, upcoming),
        href: `/pieces/${handle}`,
        photo,
        toneBg: toneBg(photo),
        left: upcoming
          ? releaseLabel(opensAt, flags, now, 'dayMonth')
          : c.price
            ? formatSitePrice(c.price.amount, c.price.currency)
            : '',
        right: upcoming
          ? ui.product.notifyMe
          : shortLine(edition.state, edition.left, edition.size, flags.showEditionNumbers),
        placeholderLabel: hasImg ? undefined : `[Photo · ${baseName}]`,
      };
    });
}

function relatedState(
  handle: string,
  editionSize: number | null | undefined,
  opensAt: string | undefined,
  related: Map<string, PieceCommerce>,
  now: number,
  flags: DisplayFlags,
): RelatedPiece['state'] {
  const base =
    related.get(handle) ||
    ({
      handle,
      published: false,
      price: null,
      editionSize: null,
      variants: [],
    } satisfies PieceCommerce);
  return describeEdition(
    { ...base, editionSize: mergeEditionSize(editionSize, base.editionSize) },
    opensAt,
    now,
    flags.showEditionNumbers,
  ).state;
}

function relatedWearPieces(
  p: RawPiece,
  pool: RawBundle['pool'],
  related: Map<string, PieceCommerce>,
  siblings: Set<string>,
  now: number,
  flags: DisplayFlags,
): NonNullable<NonNullable<RawPiece['wearWith']>['pieces']> {
  const catalogRaw = (pool || []).filter((row) => row.handle && row.title);
  const catalog: RelatedPiece[] = catalogRaw.map((row) => ({
    handle: row.handle!,
    groupId: row.groupId,
    featuredHandle: row.featuredHandle,
    destination: destinationChipLabel(row.destination, row.title),
    category: row.category || '',
    colour: row.colour || '',
    dropSlug: row.drop?.slug || '',
    number: row.number ?? 0,
    state: relatedState(row.handle!, row.editionSize, row.opensAt, related, now, flags),
    visible: row.isDeleted !== true && row.shopify?.isDeleted !== true,
  }));
  const current: RelatedPiece = {
    handle: p.handle!,
    groupId: p.groupId,
    featuredHandle: p.featuredHandle,
    destination: destinationChipLabel(p.destination, p.title),
    category: p.category?.name || '',
    colour: p.colour || '',
    dropSlug: p.drop?.slug || '',
    number: p.number ?? 0,
    state: relatedState(p.handle!, p.editionSize, p.opensAt || p.drop?.opensAt, related, now, flags),
    visible: true,
  };
  const count = (p.wearWith?.pieces || []).filter((w) => w.handle).length;
  const curatedHandles = (p.wearWith?.pieces || [])
    .map((w) => w.handle)
    .filter((h): h is string => Boolean(h) && !siblings.has(h!));
  const filled = fillRelatedRow({ current, curatedHandles, catalog, count, now });
  const byHandle = new Map(catalogRaw.map((row) => [row.handle!, row]));
  return filled.map((row) => {
    const raw = byHandle.get(row.handle);
    return {
      title: raw?.title,
      handle: row.handle,
      destination: raw?.destination,
      groupId: raw?.groupId,
      groupTitle: raw?.groupTitle,
      featuredHandle: raw?.featuredHandle,
      editionSize: raw?.editionSize,
      opensAt: raw?.opensAt,
      drop: raw?.drop,
      gallery0: raw?.gallery0,
      cardPhoto: raw?.cardPhoto,
      phase1State: raw?.phase1State,
    };
  });
}

function mapPiece(
  raw: RawBundle,
  commerce: PieceCommerce,
  related: Map<string, PieceCommerce>,
  now: number,
  flags: DisplayFlags,
): PiecePageData | null {
  const p = raw.piece;
  if (!p?.title || !p.handle || !p.drop?.code || !p.drop.opensAt) return null;

  const opensAt = p.opensAt || p.drop.opensAt;
  const commerceSized: PieceCommerce = {
    ...commerce,
    editionSize: mergeEditionSize(p.editionSize, commerce.editionSize),
  };
  const edition = describeEdition(commerceSized, opensAt, now, flags.showEditionNumbers);
  const upcoming = edition.state === 'upcoming';
  const soldOut = edition.state === 'sold-out';
  const defaults = raw.defaults?.pieceDefaults;
  const next = raw.nextDrop;

  const storefrontSizes = commerceSized.variants.map((v: PieceVariant) => ({
    size: v.size,
    variantId: v.id,
  }));
  const connectResolved = sizesFromConnect(p.connectSizes?.options, p.connectSizes?.variants);
  const resolved = mergePieceSizes({
    storefront: storefrontSizes,
    connect: connectResolved,
    guide: p.sizeGuide?.sizes || [],
  });
  const qtyBySize = new Map(
    commerceSized.variants.map((v: PieceVariant) => [v.size, v.quantityAvailable] as const),
  );
  const sizes: PieceSizeChip[] = resolved.map(({ size, variantId }) => {
    const qty = upcoming ? 0 : (qtyBySize.get(size) ?? 0);
    const hasLive = commerceSized.variants.some((v) => v.size === size);
    return {
      size,
      variantId,
      qty,
      soldOut: !upcoming && hasLive && qty <= 0,
      lastOne: !upcoming && qty === 1,
      aria: upcoming ? size : sizeChipAria(size, qty, flags.showEditionNumbers),
    };
  });

  const pool = raw.pool || [];
  const currentDest = destinationChipLabel(p.destination, p.title);
  const colourHref = (o: NonNullable<RawPiece['otherColours']>[number]): string => {
    if (!o.groupId) return `/pieces/${o.handle}`;
    const members = pool.filter((x) => x.groupId === o.groupId && x.handle);
    const same = members.find(
      (x) => destinationChipLabel(x.destination, x.title).toLowerCase() === currentDest.toLowerCase(),
    );
    if (same?.handle) return `/pieces/${same.handle}`;
    const groupMembers: GroupMember[] = members.map((x) => ({
      id: x.handle!,
      handle: x.handle!,
      number: x.number ?? 0,
      title: x.title || '',
      destination: x.destination,
      groupId: x.groupId,
      featuredHandle: x.featuredHandle,
      visible: x.isDeleted !== true,
      state: 'available',
    }));
    const picked = pickListingPiece(
      { id: o.groupId, featuredHandle: o.featuredHandle, members: groupMembers },
      now,
    );
    return `/pieces/${picked?.handle || o.handle}`;
  };

  const colours: PieceColourSwatch[] = [
    {
      colour: p.colour || '',
      swatch: p.swatch || '#F7F6F2',
      href: `/pieces/${p.handle}`,
      current: true,
      soldOut: false,
      aria: ui.product.colourSelected(p.colour || ''),
    },
    ...(p.otherColours || [])
      .filter((o) => o.handle && o.colour)
      .map((o) => {
        const href = colourHref(o);
        const handle = href.replace('/pieces/', '');
        const oc = related.get(handle) || related.get(o.handle!);
        const otherSold =
          !upcoming &&
          (o.phase1State === 'sold-out' ||
            (oc
              ? describeEdition(oc, undefined, now, flags.showEditionNumbers).state === 'sold-out'
              : false));
        return {
          colour: o.colour!,
          swatch: o.swatch || '#D6CBB5',
          href,
          current: false,
          soldOut: otherSold,
          aria: otherSold
            ? ui.product.colourSoldOut(o.colour!)
            : o.colour!,
        };
      }),
  ];

  const groupMembersRaw = sortByDestination(
    (p.groupMembers || []).filter((m) => m.handle),
    (m) => destinationChipLabel(m.destination, m.title),
  );
  const destinations: PieceDestinationChip[] =
    groupMembersRaw.length >= 2
      ? groupMembersRaw.map((m) => {
          const c = related.get(m.handle!);
          const state = c
            ? describeEdition(
                { ...c, editionSize: mergeEditionSize(m.editionSize, c.editionSize) },
                m.opensAt,
                now,
                flags.showEditionNumbers,
              ).state
            : 'upcoming';
          const label = destinationChipLabel(m.destination, m.title);
          const sold = state === 'sold-out';
          const coming = state === 'upcoming';
          return {
            handle: m.handle!,
            href: `/pieces/${m.handle}`,
            label,
            current: m.handle === p.handle,
            soldOut: sold,
            upcoming: coming,
            aria: sold ? `${label}, sold out` : label,
          };
        })
      : [];
  const grouped = destinations.length >= 2;
  const displayTitle = grouped ? p.groupTitle || p.title : p.title;
  const destinationLine = grouped ? destinationChipLabel(p.destination, p.title) : '';
  const siblings = new Set(
    grouped ? groupMembersRaw.map((m) => m.handle!).filter((h) => h !== p.handle) : [],
  );

  const filmSrc = p.film || defaults?.filmDefault;
  // Seed/design gallery for upcoming boards; used when Sanity gallery is empty.
  const seededGallery: Record<string, Photo[]> = {
    'suede-cap-sand': [
      { alt: '', placeholder: 'Suede Cap · front', tone: 'ink' },
      { alt: '', placeholder: 'Suede Cap · back embroidery', tone: 'ink2' },
      { alt: '', placeholder: 'worn, on model', tone: 'bone' },
    ],
  };
  const gallery = (p.gallery?.length ? p.gallery : seededGallery[p.handle!] || []).slice(0, 3);
  while (gallery.length < 3) {
    gallery.push({
      alt: '',
      placeholder: 'worn, on model',
      tone: 'bone',
    } as Photo);
  }

  /** Sold-out next-drop notify only. Upcoming uses preorder instead. */
  const notifyTarget =
    !upcoming && soldOut && next?.code
      ? { dropId: next._id || '', pieceId: undefined as string | undefined, code: next.code }
      : null;

  const pieceDone = (raw.defaults?.notify?.pieceDone || '').replace(
    '{drop}',
    notifyTarget?.code || next?.code || p.drop.code,
  );

  const wantCountdown = upcoming && Boolean(p.drop.showCountdown);
  const cd =
    wantCountdown && flags.showDropDates ? countdownParts(opensAt, now) : null;

  return {
    id: p._id || `piece-${p.handle}`,
    title: p.title,
    displayTitle,
    destinationLine,
    destinations,
    groupTitle: p.groupTitle || '',
    groupMembers: grouped
      ? groupMembersRaw.map((m) => {
          const c = related.get(m.handle!);
          const state = c
            ? describeEdition(
                { ...c, editionSize: mergeEditionSize(m.editionSize, c.editionSize) },
                m.opensAt,
                now,
                flags.showEditionNumbers,
              ).state
            : 'upcoming';
          return {
            handle: m.handle!,
            title: m.title || m.handle!,
            destination: destinationChipLabel(m.destination, m.title),
            state,
            priceAmount: c?.price?.amount ?? null,
            priceCurrency: c?.price?.currency ?? null,
            reference: '',
          };
        })
      : [],
    handle: p.handle,
    colour: p.colour || '',
    reference: p.reference || '',
    eyebrow: upcoming
      ? `${p.drop.code} · ${p.drop.name} · ${releaseLabel(opensAt, flags, now, 'comingShort')}`
      : `${p.drop.code} · ${p.drop.name}`,
    priceLabel: upcoming
      ? priceRevealedCopy(flags)
      : commerceSized.price
        ? formatSitePrice(commerceSized.price.amount, commerceSized.price.currency)
        : '',
    priceAmount: commerceSized.price?.amount ?? null,
    priceCurrency: commerceSized.price?.currency ?? null,
    state: edition.state,
    upcoming,
    soldOut,
    edition,
    // Upcoming: hide the "Opens … GMT. One per customer." line (countdown is separate, gated by drop.showCountdown).
    stockSubline: upcoming
      ? ''
      : soldOut
        ? soldOutDetail(edition.size, flags.showEditionNumbers)
        : flags.showEditionNumbers && edition.size != null
          ? ui.product.liveStockNumbered(edition.size)
          : ui.product.liveStock,
    gallery,
    sizes,
    colours,
    sizeNoteDefault: sizeNote(null, undefined, flags.showEditionNumbers),
    buyNotes: [
      defaults?.buyNote ||
        'One per customer. A bag does not hold a piece: it is yours once paid.',
      defaults?.deliveryLine ||
        'UK delivery 2 to 4 working days · Returns within 14 days',
    ],
    lead: p.lead || '',
    body: p.body || '',
    facts: (p.facts || []).filter(Boolean) as string[],
    care: resolveCare(p.careText, p.care),
    sizeFit: p.sizeFitText?.length ? p.sizeFitText : null,
    sizeGuide: p.sizeGuide?.sizes?.length
      ? {
          unit: p.sizeGuide.unit || 'cm',
          sizes: p.sizeGuide.sizes,
          rows: (p.sizeGuide.rows || [])
            .filter((r) => r.label && r.values?.length)
            .map((r) => ({ label: r.label!, values: r.values! })),
        }
      : null,
    deliveryText: defaults?.deliveryText || '',
    editionText: resolveEditionText(p.editionText, defaults?.editionText),
    paymentText: defaults?.paymentText || '',
    film: {
      eyebrow: filmSrc?.eyebrow || 'The art of the edition',
      title: filmSrc?.title || 'One number, written by hand',
      text: filmSrc?.text || '',
      caption: filmSrc?.caption || '[Film · 0:24, muted, captions on]',
      poster: filmSrc && 'poster' in filmSrc ? filmSrc.poster || null : null,
      videoUrl: p.film?.videoUrl || defaults?.filmDefault?.videoUrl || null,
      captionsUrl: p.film?.captionsUrl || defaults?.filmDefault?.captionsUrl || null,
    },
    wearWith: p.wearWith?.pieces?.length
      ? {
          photo: p.wearWith.photo || null,
          cards: mapWearCards(relatedWearPieces(p, raw.pool, related, siblings, now, flags), related, now, flags),
        }
      : null,
    keepExploring: (defaults?.keepExploring || [])
      .filter((k) => k.label && k.href && !isHiddenListingHref(k.href))
      .filter((k) => {
        const m = k.href!.match(/^\/pieces\/([^/?#]+)/);
        return !m || !siblings.has(m[1]!);
      })
      .map((k) => ({
        label: k.label!,
        href: k.href!,
        photo: k.photo || null,
      })),
    services: (raw.defaults?.services || [])
      .filter((s) => s.title && s.text)
      .map((s) => ({
        title: s.title!,
        text: s.text!,
        link: s.link?.href && s.link.label
          ? { label: s.link.label, href: s.link.href }
          : null,
      })),
    notify: notifyTarget
      ? {
          label: ui.product.hearFirst,
          button: ui.product.notifyMeOf(notifyTarget.code),
          dropId: notifyTarget.dropId,
          pieceId: notifyTarget.pieceId,
          success: pieceDone,
        }
      : null,
    preorder:
      upcoming && p._id
        ? {
            pieceId: p._id,
            handle: p.handle,
            pieceTitle: p.title,
            colour: p.colour || '',
            reference: p.reference || '',
            dropId: p.drop._id || undefined,
            dropCode: p.drop.code,
            sizes: sizes.map((s) => ({ size: s.size, variantId: s.variantId })),
          }
        : null,
    countdown: cd
      ? {
          opensAtMs: Date.parse(opensAt),
          aria: `Opens ${formatOpensDayTime(opensAt).replace(/^Opens /, '').replace(', ', ' at ')}`,
          days: String(cd.days),
          hours: cd.display.hours,
          minutes: cd.display.minutes,
          time: formatTimeGmt(opensAt),
        }
      : null,
    comingSoonHold: wantCountdown && !flags.showDropDates,
    showFilm: flags.showEditionFilm,
    showEditionNumbers: flags.showEditionNumbers,
    drawerNoteTemplate:
      raw.shop?.bag?.drawerNote ||
      'Pieces are not held in a bag. {leftWords} Check out now to make it yours.',
    dropCode: p.drop.code,
    dropName: p.drop.name || '',
    dropSlug: p.drop.slug || '',
    opensAt,
    seo: {
      title: p.seo?.title || `NEVMA Style - ${p.title}`,
      description: p.seo?.description,
      noindex: p.seo?.noindex,
      image: p.seo?.image,
    },
  };
}

export async function loadPiece(
  handle: string,
  cookieHeader: string | null,
): Promise<PiecePageData | null> {
  const now = nowMs();
  if (!sanityConfigured()) return null;

  try {
    const [raw, flags] = await Promise.all([
      sanityFetch<RawBundle>(pieceQuery, {
        handle,
        now: new Date(now).toISOString(),
      }),
      getDisplayFlags(),
    ]);
    if (!raw.piece?.handle) return null;

    const relatedHandles = [
      ...(raw.piece.otherColours || []).map((o) => o.handle).filter(Boolean),
      ...(raw.piece.wearWith?.pieces || []).map((p) => p.handle).filter(Boolean),
      ...(raw.piece.groupMembers || []).map((p) => p.handle).filter(Boolean),
      ...(raw.pool || []).map((p) => p.handle).filter(Boolean),
    ] as string[];
    const handles = [...new Set([handle, ...relatedHandles])];
    const provider = createCommerceProvider({
      fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
    });
    const pieces = await provider.getPieces(handles);
    const map = new Map(pieces.map((p) => [p.handle, p]));
    const commerce = map.get(handle);
    if (!commerce) return null;
    return mapPiece(raw, commerce, map, now, flags);
  } catch {
    return null;
  }
}

export function drawerNote(template: string, sizeQty: number): string {
  const leftWords =
    sizeQty === 1 ? ui.bag.drawerLast : ui.bag.drawerOthers;
  return template.replace('{leftWords}', leftWords);
}

export function sizeNoteFor(
  size: string | null,
  qty: number | undefined,
  showNumbers = true,
): string {
  return sizeNote(size, qty, showNumbers);
}
