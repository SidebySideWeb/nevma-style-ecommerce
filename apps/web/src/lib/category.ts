import { createCommerceProvider } from './commerce/provider';
import { describeEdition, mergeEditionSize } from './commerce/edition';
import { listPriceLabel } from './commerce/format';
import type { PieceCommerce } from './commerce/types';
import { fixtureFlagsFromCookie } from './chrome';
import {
  getDisplayFlags,
  HIDDEN_DISPLAY,
  priceRevealedCopy,
  releaseLabel,
  type DisplayFlags,
} from './display';
import { sizeSummaryFor } from './size-row';
import { nowMs } from './now';
import { isCommerceMock } from './server/env';
import { sanityConfigured, sanityFetch } from './sanity/client';
import { categoryQuery } from './sanity/queries';
import type { Photo } from './sanity/types';
import { hasPhotoImage, pickCardPhoto, TONE_BG } from './sanity/image';
import { filterBucket } from './pieces';
import {
  bestGroupState,
  collapseByGroup,
  formatGroupPrice,
  toGroupMember,
  type GroupMember,
  type GroupRawFields,
} from './piece-groups';
import { formatSitePrice } from './commerce/format';
import { ui } from '../content/ui';

export type CategoryChip = {
  name: string;
  slug: string;
  href: string;
  count: number;
  current: boolean;
};

export type CategoryPieceCard = {
  title: string;
  handle: string;
  href: string;
  numberPad: string;
  dropCode: string;
  cardStory: string;
  priceLabel: string;
  edition: ReturnType<typeof describeEdition>;
  sizeSummary: string;
  numberDrop: string;
  photo: Photo | null;
  toneBg: string;
  objectPosition: string;
  imgFilter: string;
  numberColor: string;
  hasImage: boolean;
  aria: string;
  featuredAria: string;
  archiveAria: string;
  tag: string;
  meterWithDrop: string;
  archiveLine: string;
  destinationsLine: string;
};

export type ComingPieceData = {
  title: string;
  handle: string;
  href: string;
  eyebrow: string;
  text: string;
  meterLine: string;
  edition: ReturnType<typeof describeEdition>;
  photoLabel: string;
  notifyLabel: string;
};

export type CategoryPageData = {
  name: string;
  slug: string;
  intro: string;
  eyebrow: string;
  chips: CategoryChip[];
  featured: CategoryPieceCard | null;
  more: CategoryPieceCard[];
  archive: CategoryPieceCard[];
  coming: ComingPieceData | null;
  seo: { title?: string; description?: string; noindex?: boolean };
};

type RawPiece = GroupRawFields & {
  title?: string;
  handle?: string;
  number?: number;
  editionSize?: number | null;
  cardStory?: string;
  cardPhoto?: Photo;
  gallery0?: Photo;
  /** Effective open date from GROQ. */
  opensAt?: string;
  drop?: { code?: string; name?: string; slug?: string; opensAt?: string } | null;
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
  sizeGuide?: { sizes?: string[] | null } | null;
};

type RawCategory = {
  category?: {
    name?: string;
    slug?: string;
    order?: number;
    intro?: string;
    comingText?: string;
    seo?: { title?: string; description?: string; noindex?: boolean };
  } | null;
  categories?: { name?: string; slug?: string; order?: number }[] | null;
  pieces?: RawPiece[] | null;
};

const LOCAL_SRC: Record<string, string> = {
  'definition-tee-white': '/images/definition-tee-white.jpg',
  'wordmark-tee-bone': '/images/wordmark-tee-bone.jpg',
  'definition-tee-bone': '/images/definition-tees-bone.jpg',
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function commerceMap(pieces: PieceCommerce[]): Map<string, PieceCommerce> {
  return new Map(pieces.map((p) => [p.handle, p]));
}

function toneBg(photo: Photo | null | undefined): string {
  const t = photo?.tone;
  return (t && TONE_BG[t as keyof typeof TONE_BG]) || TONE_BG.bone;
}

/** Mock/fidelity: STYLE 001 uses local stand-ins; STYLE 002 stays [Photo] like the boards. */
function withLocalSrc(handle: string, photo: Photo | null): Photo | null {
  if (!isCommerceMock()) return photo;
  const src = LOCAL_SRC[handle];
  if (!src) return null;
  if (!photo || !hasPhotoImage(photo)) return photo;
  return {
    ...photo,
    image: {
      ...(photo.image || {}),
      asset: { ...(photo.image?.asset || {}), url: src },
    },
  };
}

function toCard(
  p: RawPiece,
  commerce: Map<string, PieceCommerce>,
  now: number,
  flags: DisplayFlags,
): CategoryPieceCard | null {
  if (!p.handle || !p.title) return null;
  const handle = p.handle;
  const title = p.title;
  const number = p.number ?? 0;
  const opensAt = p.opensAt || p.drop?.opensAt;
  const code = p.drop?.code || '';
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
  const edition = describeEdition(c, opensAt, now, flags.showEditionNumbers);
  const photo = withLocalSrc(handle, pickCardPhoto(p.cardPhoto, p.gallery0));
  const priceLabel = listPriceLabel(c.price, {
    upcoming: edition.state === 'upcoming',
    revealed: priceRevealedCopy(flags),
  });
  return {
    title,
    handle,
    href: `/pieces/${handle}`,
    numberPad: pad2(number),
    dropCode: code,
    numberDrop: flags.showEditionNumbers ? ui.category.numberDrop(pad2(number), code) : code,
    cardStory: p.cardStory || '',
    priceLabel,
    edition,
    sizeSummary: sizeSummaryFor(
      {
        handle,
        state: edition.state,
        variants: c.variants,
        connectOptions: p.connectSizes?.options,
        connectVariants: p.connectSizes?.variants,
        guideSizes: p.sizeGuide?.sizes,
        showEditionNumbers: flags.showEditionNumbers,
      },
      false,
    ),
    photo,
    toneBg: toneBg(photo),
    objectPosition: photo?.position || 'center',
    imgFilter: edition.state === 'sold-out' ? 'grayscale(1) contrast(0.9)' : 'none',
    numberColor: photo?.tone === 'bone' ? '#0B0B0C' : '#F5F5F7',
    hasImage: hasPhotoImage(photo),
    aria: `${title}, ${priceLabel}, ${edition.stockLine}`,
    featuredAria: title,
    archiveAria: `${title}, sold out`,
    tag: edition.cardTag,
    meterWithDrop: ui.category.moreMeter(edition.stockLine, code),
    archiveLine: ui.category.archiveLine(code, edition.meterLine),
    destinationsLine: '',
  };
}

function collapseCategoryCards(
  cards: CategoryPieceCard[],
  rawPieces: RawPiece[],
  commerce: Map<string, PieceCommerce>,
  now: number,
): CategoryPieceCard[] {
  const rawByHandle = new Map(rawPieces.filter((p) => p.handle).map((p) => [p.handle!, p]));
  const meta = new Map<string, GroupMember>();
  for (const card of cards) {
    const m = toGroupMember(rawByHandle.get(card.handle) || {}, card.edition.state, commerce.get(card.handle)?.price?.amount);
    if (m) meta.set(card.handle, m);
  }
  const { rows: collapsed, membersByGroup } = collapseByGroup(cards, meta, now);
  return collapsed.map((card) => {
    const gid = meta.get(card.handle)?.groupId;
    const members = gid ? membersByGroup.get(gid) || [] : [];
    if (members.length < 2) return card;
    const best = bestGroupState(members.map((m) => m.state));
    return {
      ...card,
      destinationsLine: ui.product.destinations(members.length),
      priceLabel: formatGroupPrice(card.priceLabel, members, formatSitePrice, ui.product.fromPrice) || card.priceLabel,
      edition: { ...card.edition, state: best },
      imgFilter: best === 'sold-out' ? 'grayscale(1) contrast(0.9)' : 'none',
    };
  });
}

function mapCategory(
  raw: RawCategory,
  commerce: Map<string, PieceCommerce>,
  now: number,
  pieceCounts: Map<string, number>,
  flags: DisplayFlags = HIDDEN_DISPLAY,
): CategoryPageData | null {
  const cat = raw.category;
  if (!cat?.name || !cat.slug) return null;

  const built = (raw.pieces || [])
    .map((p) => toCard(p, commerce, now, flags))
    .filter((c): c is CategoryPieceCard => !!c);
  const cards = collapseCategoryCards(built, raw.pieces || [], commerce, now);

  const live = cards
    .filter((c) => filterBucket(c.edition.state) === 'available')
    .sort((a, b) => {
      if (b.edition.left !== a.edition.left) return b.edition.left - a.edition.left;
      return Number(a.numberPad) - Number(b.numberPad);
    });
  const archive = cards.filter((c) => c.edition.state === 'sold-out');
  const upcoming = cards.filter((c) => c.edition.state === 'upcoming');

  const featured = live[0] || null;
  const more = live.slice(1);

  let coming: ComingPieceData | null = null;
  if (!featured && upcoming[0]) {
    const u = upcoming[0];
    const rawPiece = (raw.pieces || []).find((p) => p.handle === u.handle);
    const opensAt = rawPiece?.opensAt || rawPiece?.drop?.opensAt;
    const day = releaseLabel(opensAt, flags, now, 'dayMonth');
    coming = {
      title: u.title,
      handle: u.handle,
      href: u.href,
      eyebrow: ui.category.comingIn(cat.name, u.dropCode, day),
      text: cat.comingText || u.cardStory,
      meterLine:
        flags.showEditionNumbers && u.edition.size != null
          ? flags.showDropDates
            ? ui.category.priceRevealedLine(u.edition.size)
            : `${ui.stock.editionOf(u.edition.size)} · ${ui.display.priceRevealedSoon}`
          : priceRevealedCopy(flags),
      edition: u.edition,
      photoLabel: ui.category.photoVeiled(u.title),
      notifyLabel: ui.category.notifyMe,
    };
  }

  const availableCount = live.length;
  // Live or archive-only: "N pieces · M available". Coming-only: "Arrives …".
  // Never call formatDayMon with an empty date — that threw and 404'd the page.
  const eyebrow = (() => {
    if (featured || !upcoming[0]) {
      return ui.category.piecesAvailable(cards.length, availableCount);
    }
    const rawPiece = (raw.pieces || []).find((p) => p.handle === upcoming[0]!.handle);
    const opensAt = rawPiece?.opensAt || rawPiece?.drop?.opensAt || null;
    const code = upcoming[0]?.dropCode || '';
    const day = releaseLabel(opensAt, flags, now, 'dayMonth');
    return day ? ui.category.arrives(day, code) : ui.category.arrivesSoon(code);
  })();

  const chips: CategoryChip[] = (raw.categories || [])
    .filter((c) => c.slug && c.name && (pieceCounts.get(c.slug) || 0) > 0)
    .map((c) => ({
      name: c.name!,
      slug: c.slug!,
      href: `/categories/${c.slug}`,
      count: pieceCounts.get(c.slug!) || 0,
      current: c.slug === cat.slug,
    }));

  return {
    name: cat.name,
    slug: cat.slug,
    intro: cat.intro || '',
    eyebrow,
    chips,
    featured,
    more,
    archive,
    coming,
    seo: {
      title: cat.seo?.title || `NEVMA Style - ${cat.name}`,
      description: cat.seo?.description,
      noindex: cat.seo?.noindex,
    },
  };
}

/** Counts per category slug across the site (for chips). */
async function categoryPieceCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  try {
    const rows = await sanityFetch<{ slug?: string; groupId?: string; handle?: string }[]>(
      `*[_type == "piece"]{ "slug": category->slug.current, "groupId": group._ref, "handle": coalesce(product->store.slug.current, handle.current) }`,
    );
    const seen = new Map<string, Set<string>>();
    for (const r of rows) {
      if (!r.slug) continue;
      const key = r.groupId || r.handle || '';
      const set = seen.get(r.slug) || new Set<string>();
      if (key && set.has(key)) continue;
      if (key) set.add(key);
      seen.set(r.slug, set);
      counts.set(r.slug, (counts.get(r.slug) || 0) + 1);
    }
  } catch {
    /* empty */
  }
  return counts;
}

export async function loadCategory(
  slug: string,
  cookieHeader: string | null,
): Promise<CategoryPageData | null> {
  const now = nowMs();
  if (!sanityConfigured()) return null;
  try {
    const [raw, pieceCounts, flags] = await Promise.all([
      sanityFetch<RawCategory>(categoryQuery, { slug }),
      categoryPieceCounts(),
      getDisplayFlags(),
    ]);
    if (!raw.category) return null;
    const handles = (raw.pieces || []).map((p) => p.handle).filter(Boolean) as string[];
    const provider = createCommerceProvider({
      fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
    });
    const pieces = await provider.getPieces(handles);
    return mapCategory(raw, commerceMap(pieces), now, pieceCounts, flags);
  } catch {
    return null;
  }
}

export async function firstCategorySlug(): Promise<string | null> {
  if (!sanityConfigured()) return 'tees';
  try {
    const row = await sanityFetch<{ slug?: string } | null>(
      `*[_type == "category" && count(*[_type == "piece" && references(^._id)]) > 0] | order(order asc)[0]{ "slug": slug.current }`,
    );
    return row?.slug || 'tees';
  } catch {
    return 'tees';
  }
}
