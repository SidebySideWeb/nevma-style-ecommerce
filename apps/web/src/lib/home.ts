import { createCommerceProvider } from './commerce/provider';
import {
  describeEdition,
  dropTotals,
  editionSizeOf,
  leftCount,
  mergeEditionSize,
} from './commerce/edition';
import { listPriceLabel } from './commerce/format';
import type { PieceCommerce } from './commerce/types';
import { fixtureFlagsFromCookie } from './chrome';
import {
  getDisplayFlags,
  HIDDEN_DISPLAY,
  priceRevealedCopy,
  releaseLabel,
  visibleSiteCopy,
  type DisplayFlags,
} from './display';
import { nowMs } from './now';
import { sanityConfigured, sanityFetch } from './sanity/client';
import { homeQuery } from './sanity/queries';
import type { Photo } from './sanity/types';
import { pickCardPhoto } from './sanity/image';
import {
  bestGroupState,
  collapseByGroup,
  formatGroupPrice,
  pickListingPiece,
  toGroupMember,
  type GroupMember,
  type GroupRawFields,
} from './piece-groups';
import { formatSitePrice } from './commerce/format';
import { ui } from '../content/ui';

export type HomePieceCard = {
  title: string;
  handle: string;
  href: string;
  photo: Photo;
  toneBg: string;
  objectPosition: string;
  filter: string;
  tagStyle: string;
  ariaLabel: string;
  edition: ReturnType<typeof describeEdition>;
  price: string;
  destinationsLine: string;
};

export type HomeTeaser = {
  label: string;
  index: string;
  photo: Photo;
  editionSize: number | null;
};

export type HomePageData = {
  /** Current (hero) drop opensAt - for edition state on STYLE 001 cards. */
  dropOpensAt: string;
  hero: {
    eyebrow: string;
    titleLines: string[];
    intro: string;
    leftLabel: string;
    left: number;
    capacity: number;
    /** Live inventory counter — only when the drop has opened. */
    showLeftStat: boolean;
    statSuffix: string;
    primaryHref: string;
    primaryLabel: string;
    secondaryHref: string;
    secondaryLabel: string;
    piece: {
      title: string;
      handle: string;
      href: string;
      ariaLabel: string;
      photo: Photo;
      objectPosition: string;
      edition: ReturnType<typeof describeEdition>;
    };
  };
  pieces: {
    eyebrow: string;
    title: string;
    linkLabel: string;
    linkHref: string;
    cards: HomePieceCard[];
  };
  signal: null | {
    code: string;
    name: string;
    slug: string;
    opensAt: string;
    opensAtMs: number;
    summary: string;
    homeNote: string;
    backgroundSrc: string;
    dropId: string;
    showCountdown: boolean;
    comingSoon: boolean;
    teasers: HomeTeaser[];
  };
  rules: {
    title: string;
    titleMuted: string;
    items: { mark: string; title: string; text: string }[];
  };
  story: {
    eyebrow: string;
    title: string;
    text: string;
    linkLabel: string;
    photo: Photo;
  };
  world: {
    title: string;
    titleMuted: string;
    cards: {
      label: string;
      labelMuted: string;
      text: string;
      url: string;
      ariaLabel: string;
      photo: Photo;
    }[];
  };
  seo: {
    title?: string;
    description?: string;
    noindex?: boolean;
    image?: { asset?: { _id?: string; url?: string } | null } | null;
  };
};

type RawPiece = GroupRawFields & {
  title?: string;
  handle?: string;
  editionSize?: number | null;
  cardPhoto?: Photo;
  gallery0?: Photo;
  /** Effective open date from GROQ. */
  opensAt?: string;
  drop?: { code?: string; name?: string; slug?: string; opensAt?: string; showCountdown?: boolean };
};

type RawHome = {
  page?: {
    hero?: {
      titleLines?: string[];
      intro?: string;
      statSuffix?: string;
      primaryLabel?: string;
      secondaryLabel?: string;
      drop?: {
        code?: string;
        name?: string;
        slug?: string;
        opensAt?: string;
        pieces?: RawPiece[] | null;
      } | null;
      piece?: RawPiece | null;
      photo?: Photo;
    };
    pieces?: { title?: string; linkLabel?: string };
    next?: {
      drop?: {
        _id?: string;
        code?: string;
        name?: string;
        slug?: string;
        opensAt?: string;
        showCountdown?: boolean;
        summary?: string;
        pieces?: RawPiece[] | null;
      } | null;
      background?: Photo;
      teasers?: Photo[] | null;
    };
    rules?: {
      title?: string;
      titleMuted?: string;
      items?: { mark?: string; title?: string; text?: string }[] | null;
    };
    story?: {
      photo?: Photo;
      eyebrow?: string;
      title?: string;
      text?: string;
      linkLabel?: string;
    };
    world?: {
      title?: string;
      titleMuted?: string;
      cards?: {
        photo?: Photo;
        label?: string;
        labelMuted?: string;
        text?: string;
        url?: string;
        ariaLabel?: string;
      }[] | null;
    };
    seo?: {
      title?: string;
      description?: string;
      noindex?: boolean;
      image?: { asset?: { _id?: string; url?: string } | null } | null;
    };
  } | null;
  defaults?: { notify?: { homeNote?: string } } | null;
};

const TONE_BG: Record<string, string> = {
  black: '#000000',
  ink: '#0B0B0C',
  ink2: '#141418',
  bone: '#D9D3C8',
};

function toneBg(photo: Photo | undefined | null): string {
  const t = photo?.tone;
  return (t && TONE_BG[t]) || TONE_BG.bone!;
}

function localPhoto(src: string, alt: string, position?: string, tone?: string): Photo {
  return {
    alt,
    position: position ?? null,
    tone: (tone as Photo extends { tone?: infer T } ? T : never) ?? null,
    // Local fidelity stand-in when Sanity asset missing - Photo.astro needs asset.url-shaped data.
    image: {
      asset: { url: src, metadata: { dimensions: { width: 1200, height: 1500 } } },
    },
  };
}

/** Signal teaser label: design shows "Suede Cap", seed title is "Suede Cap · Sand". */
export function teaserLabel(title: string): string {
  const i = title.indexOf(' · ');
  return i === -1 ? title : title.slice(0, i);
}

function heroAria(title: string): string {
  return title.replace(/ · /g, ', ');
}

function cardAria(title: string, price: string, edition: ReturnType<typeof describeEdition>): string {
  const stock =
    edition.state === 'sold-out'
      ? 'sold out'
      : edition.shortLine || edition.stockLine || 'available';
  return `${title}, ${price}, ${stock}`;
}

function tagStyle(state: ReturnType<typeof describeEdition>['state']): string {
  if (state === 'sold-out') return 'position: absolute; left: 14px; top: 14px; background: #D9D3C8; color: #3E3B35';
  return 'position: absolute; left: 14px; top: 14px; background: #0B0B0C; color: #F5F2EC';
}

function piecePhoto(p: RawPiece | null | undefined, fallback: Photo): Photo {
  return pickCardPhoto(p?.cardPhoto, p?.gallery0) || fallback;
}

function commerceMap(
  pieces: PieceCommerce[],
): Map<string, PieceCommerce> {
  return new Map(pieces.map((p) => [p.handle, p]));
}

function buildCards(
  rawPieces: RawPiece[],
  commerce: Map<string, PieceCommerce>,
  dropOpensAt: string | undefined,
  now: number,
  flags: DisplayFlags = HIDDEN_DISPLAY,
): HomePieceCard[] {
  return rawPieces
    .filter((p) => p.handle && p.title)
    .map((p) => {
      const handle = p.handle!;
      const title = p.title!;
      const pieceOpensAt = p.opensAt || dropOpensAt;
      const base =
        commerce.get(handle) ||
        ({
          handle,
          published: true,
          price: null,
          editionSize: null,
          variants: [],
        } satisfies PieceCommerce);
      const c: PieceCommerce = {
        ...base,
        editionSize: mergeEditionSize(p.editionSize, base.editionSize),
      };
      const edition = describeEdition(c, pieceOpensAt, now, flags.showEditionNumbers);
      const price = listPriceLabel(c.price, {
        upcoming: edition.state === 'upcoming',
        revealed: priceRevealedCopy(flags),
      });
      const photo = piecePhoto(p, localPhoto(`/images/${handle}.jpg`, '', 'center', 'bone'));
      return {
        title,
        handle,
        href: `/pieces/${handle}`,
        photo,
        toneBg: toneBg(photo),
        objectPosition: photo?.position || 'center',
        filter: edition.state === 'sold-out' ? 'grayscale(1) contrast(0.9)' : 'none',
        tagStyle: tagStyle(edition.state),
        ariaLabel: cardAria(title, price, edition),
        edition,
        price,
        destinationsLine: '',
      };
    });
}

function collapseHomeCards(
  cards: HomePieceCard[],
  rawPieces: RawPiece[],
  commerce: Map<string, PieceCommerce>,
  now: number,
): HomePieceCard[] {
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
      price: formatGroupPrice(card.price, members, formatSitePrice, ui.product.fromPrice) || card.price,
      edition: { ...card.edition, state: best },
      filter: best === 'sold-out' ? 'grayscale(1) contrast(0.9)' : 'none',
    };
  });
}

/** Design-matching home when Sanity is offline. */
export const homeFallback: HomePageData = (() => {
  const now = Date.parse('2026-10-23T13:00:00Z');
  const opensAt = '2026-10-02T17:00:00Z';
  const signalOpens = '2026-12-04T18:00:00Z';
  const fixture = {
    'definition-tee-white': {
      handle: 'definition-tee-white',
      published: true,
      price: { amount: '85.00', currency: 'EUR' },
      editionSize: 5,
      variants: [
        { id: 'a', size: 'S', quantityAvailable: 0, availableForSale: false },
        { id: 'b', size: 'M', quantityAvailable: 1, availableForSale: true },
        { id: 'c', size: 'L', quantityAvailable: 2, availableForSale: true },
        { id: 'd', size: 'XL', quantityAvailable: 0, availableForSale: false },
      ],
    },
    'wordmark-tee-bone': {
      handle: 'wordmark-tee-bone',
      published: true,
      price: { amount: '75.00', currency: 'EUR' },
      editionSize: 5,
      variants: [
        { id: 'a', size: 'S', quantityAvailable: 0, availableForSale: false },
        { id: 'b', size: 'M', quantityAvailable: 0, availableForSale: false },
        { id: 'c', size: 'L', quantityAvailable: 1, availableForSale: true },
        { id: 'd', size: 'XL', quantityAvailable: 0, availableForSale: false },
      ],
    },
    'definition-tee-bone': {
      handle: 'definition-tee-bone',
      published: true,
      price: { amount: '85.00', currency: 'EUR' },
      editionSize: 5,
      variants: [
        { id: 'a', size: 'S', quantityAvailable: 0, availableForSale: false },
        { id: 'b', size: 'M', quantityAvailable: 0, availableForSale: false },
        { id: 'c', size: 'L', quantityAvailable: 0, availableForSale: false },
        { id: 'd', size: 'XL', quantityAvailable: 0, availableForSale: false },
      ],
    },
  } as const satisfies Record<string, PieceCommerce>;

  const raw: RawPiece[] = [
    {
      title: 'Definition Tee · White',
      handle: 'definition-tee-white',
      cardPhoto: localPhoto(
        '/images/definition-tee-white.jpg',
        'White NEVMA definition t-shirt on black',
        'center 42%',
        'black',
      ),
    },
    {
      title: 'Wordmark Tee · Bone',
      handle: 'wordmark-tee-bone',
      cardPhoto: localPhoto(
        '/images/wordmark-tee-bone.jpg',
        '',
        'center 55%',
        'bone',
      ),
    },
    {
      title: 'Definition Tee · Bone',
      handle: 'definition-tee-bone',
      cardPhoto: localPhoto(
        '/images/definition-tees-bone.jpg',
        '',
        'center 35%',
        'bone',
      ),
    },
  ];
  const map = commerceMap(Object.values(fixture));
  const cards = buildCards(raw, map, opensAt, now, HIDDEN_DISPLAY);
  const totals = dropTotals(
    cards.map((c) => ({ left: c.edition.left, editionSize: c.edition.size })),
  );
  const heroPiece = cards[0]!;
  return {
    dropOpensAt: opensAt,
    hero: {
      eyebrow: `STYLE 001 · Definition · Available now`,
      titleLines: ['The word,', 'worn.'],
      intro:
        'Printed with the definition of the name. When an edition is gone, it is gone: nothing is restocked.',
      leftLabel: totals.label,
      left: totals.left,
      capacity: totals.capacity,
      showLeftStat: false,
      statSuffix: 'pieces left in this drop',
      primaryHref: '/drops/style-001',
      primaryLabel: ui.home.shopTheDrop,
      secondaryHref: '/story',
      secondaryLabel: ui.home.theStory,
      piece: {
        title: heroPiece.title,
        handle: heroPiece.handle,
        href: heroPiece.href,
        ariaLabel: heroAria(heroPiece.title),
        photo: heroPiece.photo,
        objectPosition: heroPiece.objectPosition,
        edition: heroPiece.edition,
      },
    },
    pieces: {
      eyebrow: `STYLE 001 · Definition`,
      title: 'The pieces',
      linkLabel: ui.home.aboutThisDrop,
      linkHref: '/drops/style-001',
      cards,
    },
    signal: {
      code: 'STYLE 002',
      name: 'Signal',
      slug: 'style-002',
      opensAt: signalOpens,
      opensAtMs: Date.parse(signalOpens),
      summary:
        'Revealed when the drop opens. People on the list hear first.',
      homeNote: 'One email when the drop opens. No newsletter unless you ask for it.',
      backgroundSrc: '/images/ribbon-cut.webp',
      dropId: 'drop.style-002',
      showCountdown: false,
      comingSoon: false,
      teasers: [
        {
          label: 'Signal Overshirt',
          index: '01',
          photo: { placeholder: 'overshirt', tone: 'ink', image: null },
          editionSize: null,
        },
        {
          label: 'Suede Cap',
          index: '02',
          photo: { placeholder: 'cap', tone: 'ink', image: null },
          editionSize: null,
        },
        {
          label: 'Silk Square 70',
          index: '03',
          photo: { placeholder: 'silk square', tone: 'ink', image: null },
          editionSize: null,
        },
      ],
    },
    rules: {
      title: 'Limited.',
      titleMuted: 'Then never again.',
      items: [
        {
          mark: 'N',
          title: 'Made to a number',
          text: 'Each colourway has a fixed edition size across all sizes. The counter on every piece is live.',
        },
        {
          mark: 'N',
          title: 'Numbered by hand',
          text: 'Your piece is numbered when it is packed, and the number is written into your order.',
        },
        {
          mark: '00',
          title: 'Never restocked',
          text: 'No second runs, no new colours of an old piece. A sold-out edition stays sold out.',
        },
        {
          mark: '∞',
          title: 'Kept in the archive',
          text: 'Every piece stays on the site after it sells out, with its drop, story and edition.',
        },
      ],
    },
    story: {
      eyebrow: 'The story',
      title: 'Not merchandise. Limited objects of identity.',
      text: 'NEVMA Style is the third pillar of NEVMA, next to the label and Moments. It makes few things, slowly, in deliberate numbers, so that wearing one means something.',
      linkLabel: ui.home.readTheStory,
      photo: localPhoto(
        '/images/carved-wall.jpg',
        'The NEVMA name carved into a stone wall',
      ),
    },
    world: {
      title: 'The world of',
      titleMuted: 'NEVMA',
      cards: [
        {
          label: 'NEVMA',
          labelMuted: 'The Label',
          text: 'Original music every month across Pop, House, Techno and Chill & Instrumental.',
          url: 'https://example.com/[nevma-music]',
          ariaLabel: 'NEVMA Music, opens the music site',
          photo: localPhoto('/images/crowd.jpg', ''),
        },
        {
          label: 'NEVMA',
          labelMuted: 'Moments',
          text: 'More than events. Some pieces are released only at a Moment, then online.',
          url: 'https://example.com/[nevma-moments]',
          ariaLabel: 'NEVMA Moments, opens the music site',
          photo: localPhoto('/images/stage.jpg', ''),
        },
      ],
    },
    seo: { title: 'NEVMA Style - Home' },
  };
})();

function mapHome(
  raw: RawHome,
  commerce: Map<string, PieceCommerce>,
  now: number,
  flags: DisplayFlags = HIDDEN_DISPLAY,
): HomePageData {
  const page = raw.page;
  if (!page?.hero?.drop?.pieces?.length) return homeFallback;

  const drop = page.hero.drop;
  const opensAt = drop.opensAt;
  const allCards = buildCards(drop.pieces || [], commerce, opensAt, now, flags);
  if (!allCards.length) return homeFallback;
  const cards = collapseHomeCards(allCards, drop.pieces || [], commerce, now);

  const totals = dropTotals(
    allCards.map((c) => ({ left: c.edition.left, editionSize: c.edition.size })),
  );
  const dropOpenMs = opensAt ? Date.parse(opensAt) : NaN;
  const dropIsOpen = !Number.isNaN(dropOpenMs) && dropOpenMs <= now;
  const anyLeft = totals.left > 0;
  const status = !dropIsOpen
    ? ui.display.comingSoon
    : anyLeft
      ? 'Available now'
      : ui.stock.soldOut;
  const heroHandle = page.hero.piece?.handle || cards[0]!.handle;
  const heroMeta = (drop.pieces || []).find((p) => p.handle === heroHandle);
  const heroGroupId = heroMeta?.groupId;
  let heroCard = allCards.find((c) => c.handle === heroHandle) || cards[0]!;
  if (heroGroupId) {
    const members = allCards
      .map((c) => {
        const raw = (drop.pieces || []).find((p) => p.handle === c.handle);
        return raw ? toGroupMember(raw, c.edition.state, commerce.get(c.handle)?.price?.amount) : null;
      })
      .filter((m): m is GroupMember => !!m && m.groupId === heroGroupId);
    const picked = pickListingPiece(
      { id: heroGroupId, featuredHandle: heroMeta?.featuredHandle, members },
      now,
    );
    heroCard = allCards.find((c) => c.handle === picked?.handle) || heroCard;
  } else {
    heroCard = cards.find((c) => c.handle === heroHandle) || heroCard;
  }
  const heroPhoto = page.hero.photo || heroCard.photo;

  const next = page.next?.drop;
  const nextOpen = next?.opensAt ? Date.parse(next.opensAt) : NaN;
  const signal =
    next?.code && next.name && next.opensAt && !Number.isNaN(nextOpen) && nextOpen > now
      ? {
          code: next.code,
          name: next.name,
          slug: next.slug || 'style-002',
          opensAt: next.opensAt,
          opensAtMs: nextOpen,
          summary: visibleSiteCopy(next.summary || '', flags),
          homeNote:
            raw.defaults?.notify?.homeNote ||
            'One email when the drop opens. No newsletter unless you ask for it.',
          backgroundSrc:
            page.next?.background?.image?.asset?.url || '/images/ribbon-cut.webp',
          dropId: next._id || `drop.${next.slug || 'style-002'}`,
          showCountdown: Boolean(next.showCountdown) && flags.showDropDates,
          comingSoon: Boolean(next.showCountdown) && !flags.showDropDates,
          teasers: collapseHomeCards(
            buildCards(next.pieces || [], commerce, next.opensAt, now, flags),
            next.pieces || [],
            commerce,
            now,
          )
            .slice(0, 3)
            .map((card, i) => {
            const p = (next.pieces || []).find((x) => x.handle === card.handle) || {};
            return {
            label: teaserLabel(card.title || p.title || ''),
            index: String(i + 1).padStart(2, '0'),
            photo: page.next?.teasers?.[i] || {
              placeholder: ['overshirt', 'cap', 'silk square'][i] || 'piece',
              tone: 'ink' as const,
              image: null,
            },
            editionSize: flags.showEditionNumbers
              ? editionSizeOf({ editionSize: p.editionSize })
              : null,
            };
          }),
        }
      : null;

  return {
    dropOpensAt: opensAt || homeFallback.dropOpensAt,
    hero: {
      eyebrow: `${drop.code} · ${drop.name} · ${status}`,
      titleLines: page.hero.titleLines?.length
        ? page.hero.titleLines
        : homeFallback.hero.titleLines,
      intro: visibleSiteCopy(page.hero.intro || homeFallback.hero.intro, flags),
      leftLabel: totals.label,
      left: totals.left,
      capacity: totals.capacity,
      showLeftStat: dropIsOpen && flags.showEditionNumbers,
      statSuffix: page.hero.statSuffix || homeFallback.hero.statSuffix,
      primaryHref: `/drops/${drop.slug || 'style-001'}`,
      primaryLabel: page.hero.primaryLabel || ui.home.shopTheDrop,
      secondaryHref: '/story',
      secondaryLabel: page.hero.secondaryLabel || ui.home.theStory,
      piece: {
        title: heroCard.title,
        handle: heroCard.handle,
        href: heroCard.href,
        ariaLabel: heroAria(heroCard.title),
        photo: heroPhoto,
        objectPosition: heroPhoto?.position || heroCard.objectPosition,
        edition: heroCard.edition,
      },
    },
    pieces: {
      eyebrow: (() => {
        const dateBit = releaseLabel(opensAt, flags, now, 'releasedShort');
        return dateBit ? `${drop.code} · ${drop.name} · ${dateBit}` : `${drop.code} · ${drop.name}`;
      })(),
      title: page.pieces?.title || 'The pieces',
      linkLabel: page.pieces?.linkLabel || ui.home.aboutThisDrop,
      linkHref: `/drops/${drop.slug || 'style-001'}`,
      cards,
    },
    signal,
    rules: {
      title: visibleSiteCopy(page.rules?.title || homeFallback.rules.title, flags),
      titleMuted: page.rules?.titleMuted || homeFallback.rules.titleMuted,
      items:
        page.rules?.items?.map((it) => ({
          mark:
            !flags.showEditionNumbers && (it.mark || '').includes('N°') ? 'N' : it.mark || '',
          title: visibleSiteCopy(it.title || '', flags),
          text: visibleSiteCopy(it.text || '', flags),
        })) || homeFallback.rules.items,
    },
    story: {
      eyebrow: page.story?.eyebrow || homeFallback.story.eyebrow,
      title: page.story?.title || homeFallback.story.title,
      text: page.story?.text || homeFallback.story.text,
      linkLabel: page.story?.linkLabel || ui.home.readTheStory,
      photo: page.story?.photo || homeFallback.story.photo,
    },
    world: {
      title: page.world?.title || homeFallback.world.title,
      titleMuted: page.world?.titleMuted || homeFallback.world.titleMuted,
      cards:
        page.world?.cards?.map((c, i) => ({
          label: c.label || 'NEVMA',
          labelMuted: c.labelMuted || '',
          text: c.text || '',
          url: c.url || '#',
          ariaLabel: c.ariaLabel || '',
          photo: c.photo || homeFallback.world.cards[i]?.photo || localPhoto('/images/crowd.jpg', ''),
        })) || homeFallback.world.cards,
    },
    seo: {
      title: page.seo?.title || homeFallback.seo.title,
      description: page.seo?.description,
      noindex: page.seo?.noindex,
      image: page.seo?.image,
    },
  };
}

export async function loadHome(cookieHeader: string | null): Promise<HomePageData> {
  const now = nowMs();
  const provider = createCommerceProvider({
    fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
  });

  if (!sanityConfigured()) {
    // Still attach live fixture commerce onto the fallback structure.
    const handles = homeFallback.pieces.cards.map((c) => c.handle);
    const pieces = await provider.getPieces(handles);
    const flags = await getDisplayFlags();
    return mapHome(
      {
        page: {
          hero: {
            titleLines: homeFallback.hero.titleLines,
            intro: homeFallback.hero.intro,
            statSuffix: homeFallback.hero.statSuffix,
            primaryLabel: homeFallback.hero.primaryLabel,
            secondaryLabel: homeFallback.hero.secondaryLabel,
            drop: {
              code: 'STYLE 001',
              name: 'Definition',
              slug: 'style-001',
              opensAt: '2026-10-02T17:00:00Z',
              pieces: homeFallback.pieces.cards.map((c) => ({
                title: c.title,
                handle: c.handle,
                cardPhoto: c.photo,
              })),
            },
            piece: {
              title: homeFallback.hero.piece.title,
              handle: homeFallback.hero.piece.href.replace('/pieces/', ''),
              cardPhoto: homeFallback.hero.piece.photo,
            },
          },
          pieces: {
            title: homeFallback.pieces.title,
            linkLabel: homeFallback.pieces.linkLabel,
          },
          next: homeFallback.signal
            ? {
                drop: {
                  _id: homeFallback.signal.dropId,
                  code: homeFallback.signal.code,
                  name: homeFallback.signal.name,
                  slug: homeFallback.signal.slug,
                  opensAt: homeFallback.signal.opensAt,
                  summary: homeFallback.signal.summary,
                  pieces: homeFallback.signal.teasers.map((t) => ({
                    title: t.label === 'Suede Cap' ? 'Suede Cap · Sand' : t.label,
                    handle: t.label.toLowerCase().replace(/\s+/g, '-'),
                  })),
                },
                teasers: homeFallback.signal.teasers.map((t) => t.photo),
              }
            : undefined,
          rules: homeFallback.rules,
          story: homeFallback.story,
          world: homeFallback.world,
          seo: homeFallback.seo,
        },
        defaults: { notify: { homeNote: homeFallback.signal?.homeNote } },
      },
      commerceMap(pieces),
      now,
      flags,
    );
  }

  try {
    const [raw, flags] = await Promise.all([sanityFetch<RawHome>(homeQuery), getDisplayFlags()]);
    const handles = [
      ...(raw.page?.hero?.drop?.pieces || []).map((p) => p.handle).filter(Boolean),
      ...(raw.page?.next?.drop?.pieces || []).map((p) => p.handle).filter(Boolean),
    ] as string[];
    const pieces = await provider.getPieces([...new Set(handles)]);
    return mapHome(raw, commerceMap(pieces), now, flags);
  } catch {
    return homeFallback;
  }
}

/** Recompute one piece's edition from the provider (server islands). */
export async function loadPieceEdition(
  handle: string,
  opensAt: string | null | undefined,
  cookieHeader: string | null,
  sanityEditionSize?: number | null,
) {
  const flags = await getDisplayFlags();
  const provider = createCommerceProvider({
    fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
  });
  const piece = await provider.getPiece(handle);
  if (!piece) {
    return describeEdition(
      {
        handle,
        published: true,
        price: null,
        editionSize: mergeEditionSize(sanityEditionSize, null),
        variants: [],
      },
      opensAt,
      nowMs(),
      flags.showEditionNumbers,
    );
  }
  return describeEdition(
    { ...piece, editionSize: mergeEditionSize(sanityEditionSize, piece.editionSize) },
    opensAt,
    nowMs(),
    flags.showEditionNumbers,
  );
}

export async function loadDropLeft(
  handles: string[],
  cookieHeader: string | null,
): Promise<{ label: string; left: number; capacity: number }> {
  const provider = createCommerceProvider({
    fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
  });
  const pieces = await provider.getPieces(handles);
  const rows = pieces.map((p) => ({
    left: leftCount(p.variants),
    editionSize: editionSizeOf(p),
  }));
  for (const h of handles) {
    if (!pieces.some((p) => p.handle === h)) rows.push({ left: 0, editionSize: null });
  }
  const totals = dropTotals(rows);
  return totals;
}
