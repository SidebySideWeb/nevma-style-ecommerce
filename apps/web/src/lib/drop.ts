import { createCommerceProvider } from './commerce/provider';
import {
  describeEdition,
  dropTotals,
  editionSizeOf,
  mergeEditionSize,
} from './commerce/edition';
import { hasPositivePrice, listPriceLabel } from './commerce/format';
import type { PieceCommerce } from './commerce/types';
import { fixtureFlagsFromCookie } from './chrome';
import { getDisplayFlags, priceRevealedCopy, releaseLabel, visibleSiteCopy, type DisplayFlags } from './display';
import { nowMs } from './now';
import { sanityConfigured, sanityFetch } from './sanity/client';
import { dropQuery } from './sanity/queries';
import { lineTextToHtml } from './sanity/prose';
import type { Photo, Prose } from './sanity/types';
import { pickCardPhoto } from './sanity/image';
import { buildSizeRow, type SizeRow } from './size-row';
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

export type DropPieceRow = {
  title: string;
  handle: string;
  href: string;
  number: number;
  numberLabel: string;
  pieceIndexLabel: string;
  cardStory: string;
  photo: Photo | null;
  toneBg: string;
  objectPosition: string;
  filter: string;
  numberColor: string;
  flip: boolean;
  price: string | null;
  upcoming: boolean;
  edition: ReturnType<typeof describeEdition>;
  sizeRow: SizeRow;
  ctaHref: string;
  ctaLabel: string;
  ctaClass: string;
  destinationsLine: string;
};

export type DropPageData = {
  code: string;
  name: string;
  slug: string;
  opensAt: string;
  upcoming: boolean;
  eyebrow: string;
  introHtml: string;
  piecesCountLabel: string;
  editionLabel: string;
  leftPad: string;
  capacity: number;
  left: number;
  pieces: DropPieceRow[];
  definition: null | {
    word: string;
    pos: string;
    meaning: string;
    photo: Photo | null;
  };
  notesIntro: string;
  notes: { title: string; text: string }[];
  next: null | { code: string; name: string; slug: string; eyebrow: string };
  prev: null | { code: string; name: string; slug: string };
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
  phase1State?: string;
  /** Effective open date from GROQ. */
  opensAt?: string;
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

type RawDrop = {
  drop?: {
    code?: string;
    name?: string;
    slug?: string;
    opensAt?: string;
    showCountdown?: boolean;
    intro?: Prose;
    pieces?: RawPiece[] | null;
    definition?: {
      word?: string;
      pos?: string;
      meaning?: string;
      image?: Photo;
    } | null;
    notesIntro?: string | null;
    notes?: { title?: string; text?: string }[] | null;
    seo?: { title?: string; description?: string; noindex?: boolean };
  } | null;
  siblings?: {
    prev?: { code?: string; name?: string; slug?: string; opensAt?: string } | null;
    next?: { code?: string; name?: string; slug?: string; opensAt?: string } | null;
  };
};

const TONE_BG: Record<string, string> = {
  black: '#000000',
  ink: '#0B0B0C',
  ink2: '#141418',
  bone: '#D9D3C8',
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toneBg(photo: Photo | undefined | null): string {
  const t = photo?.tone;
  return (t && TONE_BG[t]) || TONE_BG.bone!;
}

function commerceMap(pieces: PieceCommerce[]): Map<string, PieceCommerce> {
  return new Map(pieces.map((p) => [p.handle, p]));
}

function buildRows(
  rawPieces: RawPiece[],
  commerce: Map<string, PieceCommerce>,
  dropOpensAt: string | undefined,
  now: number,
  dropUpcoming: boolean,
  flags: DisplayFlags,
): DropPieceRow[] {
  const total = rawPieces.length;
  return rawPieces
    .filter((p) => p.handle && p.title)
    .map((p, i) => {
      const handle = p.handle!;
      const title = p.title!;
      const number = p.number ?? i + 1;
      const pieceOpensAt = p.opensAt || dropOpensAt;
      const base =
        commerce.get(handle) ||
        ({
          handle,
          published: !dropUpcoming,
          price: null,
          editionSize: null,
          variants: [],
        } satisfies PieceCommerce);
      const c: PieceCommerce = {
        ...base,
        editionSize: mergeEditionSize(p.editionSize, base.editionSize),
      };
      const edition = describeEdition(c, pieceOpensAt, now, flags.showEditionNumbers);
      const photo = pickCardPhoto(p.cardPhoto, p.gallery0);
      const soldOut = edition.state === 'sold-out';
      const pieceUpcoming = edition.state === 'upcoming';
      const price = pieceUpcoming
        ? priceRevealedCopy(flags)
        : hasPositivePrice(c.price)
          ? listPriceLabel(c.price)
          : null;
      return {
        title,
        handle,
        href: `/pieces/${handle}`,
        number,
        numberLabel: flags.showEditionNumbers ? `N° ${pad2(number)}` : '',
        pieceIndexLabel: flags.showEditionNumbers ? ui.drop.pieceOf(pad2(i + 1), pad2(total)) : '',
        cardStory: visibleSiteCopy(p.cardStory || '', flags),
        photo,
        toneBg: toneBg(photo),
        objectPosition: photo?.position || 'center',
        filter: soldOut ? 'grayscale(1) contrast(0.9)' : 'none',
        numberColor: photo?.tone === 'black' ? '#F5F5F7' : '#0B0B0C',
        flip: i % 2 === 1,
        price,
        upcoming: edition.state === 'upcoming',
        edition,
        sizeRow: buildSizeRow({
          handle,
          state: edition.state,
          variants: c.variants,
          connectOptions: p.connectSizes?.options,
          connectVariants: p.connectSizes?.variants,
          guideSizes: p.sizeGuide?.sizes,
          showEditionNumbers: flags.showEditionNumbers,
        }),
        ctaHref: `/pieces/${handle}`,
        ctaLabel: ui.drop.viewThePiece,
        ctaClass: soldOut ? 's-btn s-btn-o' : 's-btn s-btn-p',
        destinationsLine: '',
      };
    });
}

function collapseDropRows(
  rows: DropPieceRow[],
  rawPieces: RawPiece[],
  commerce: Map<string, PieceCommerce>,
  now: number,
): DropPieceRow[] {
  const rawByHandle = new Map(rawPieces.filter((p) => p.handle).map((p) => [p.handle!, p]));
  const meta = new Map<string, GroupMember>();
  for (const row of rows) {
    const raw = rawByHandle.get(row.handle) || {};
    const m = toGroupMember(raw, row.edition.state, commerce.get(row.handle)?.price?.amount);
    if (m) meta.set(row.handle, m);
  }
  const { rows: collapsed, membersByGroup } = collapseByGroup(rows, meta, now);
  return collapsed.map((row, i) => {
    const gid = meta.get(row.handle)?.groupId;
    const members = gid ? membersByGroup.get(gid) || [] : [];
    const indexLabel = row.pieceIndexLabel
      ? ui.drop.pieceOf(pad2(i + 1), pad2(collapsed.length))
      : '';
    if (members.length < 2) {
      return {
        ...row,
        flip: i % 2 === 1,
        destinationsLine: '',
        pieceIndexLabel: indexLabel,
      };
    }
    const best = bestGroupState(members.map((m) => m.state));
    const price = formatGroupPrice(row.price, members, formatSitePrice, ui.product.fromPrice);
    return {
      ...row,
      flip: i % 2 === 1,
      destinationsLine: ui.product.destinations(members.length),
      pieceIndexLabel: indexLabel,
      price,
      edition: { ...row.edition, state: best },
      filter: best === 'sold-out' ? 'grayscale(1) contrast(0.9)' : 'none',
      upcoming: best === 'upcoming',
      ctaClass: best === 'sold-out' ? 's-btn s-btn-o' : 's-btn s-btn-p',
    };
  });
}

function mapDrop(
  raw: RawDrop,
  commerce: Map<string, PieceCommerce>,
  now: number,
  flags: DisplayFlags,
): DropPageData | null {
  const d = raw.drop;
  if (!d?.code || !d.name || !d.slug || !d.opensAt) return null;

  const opensMs = Date.parse(d.opensAt);
  const upcoming = !Number.isNaN(opensMs) && opensMs > now;
  const allRows = buildRows(d.pieces || [], commerce, d.opensAt, now, upcoming, flags);
  const pieces = collapseDropRows(allRows, d.pieces || [], commerce, now);
  const totals = dropTotals(
    allRows.map((p) => ({ left: p.edition.left, editionSize: p.edition.size })),
  );
  const sized = allRows
    .map((p) => editionSizeOf({ editionSize: p.edition.size }))
    .filter((n): n is number => n != null);
  // Only show "N each" when every piece shares the same edition size.
  const editionSize =
    sized.length === allRows.length && allRows.length > 0 && sized.every((n) => n === sized[0])
      ? sized[0]!
      : null;

  const next = raw.siblings?.next;
  const prev = raw.siblings?.prev;

  return {
    code: d.code,
    name: d.name,
    slug: d.slug,
    opensAt: d.opensAt,
    upcoming,
    eyebrow: flags.showDropDates
      ? upcoming
        ? `Drop · ${releaseLabel(d.opensAt, flags, now, 'opensLong')}`
        : `Drop · ${releaseLabel(d.opensAt, flags, now, 'releasedLong')}`
      : upcoming
        ? `${d.code} · ${d.name} · ${ui.display.releasedSoonEyebrow}`
        : `${d.code} · ${d.name}`,
    introHtml: lineTextToHtml(
      (d.intro || []).map((node) =>
        node._type === 'block'
          ? {
              ...node,
              children: (node.children || []).map((child) => ({
                ...child,
                text: visibleSiteCopy(child.text || '', flags),
              })),
            }
          : node,
      ),
    ),
    piecesCountLabel: pad2(pieces.length),
    editionLabel:
      flags.showEditionNumbers && editionSize != null ? ui.drop.editionEachValue(editionSize) : '',
    leftPad: flags.showEditionNumbers ? pad2(totals.left) : '',
    capacity: flags.showEditionNumbers ? totals.capacity : 0,
    left: totals.left,
    pieces,
    definition:
      d.definition?.word && d.definition.meaning
        ? {
            word: d.definition.word,
            pos: d.definition.pos || 'noun',
            meaning: d.definition.meaning,
            photo: d.definition.image || null,
          }
        : null,
    notesIntro: visibleSiteCopy(d.notesIntro || '', flags),
    notes: (d.notes || [])
      .filter((n) => n.title && n.text)
      .map((n) => ({
        title: visibleSiteCopy(n.title!, flags),
        text: visibleSiteCopy(n.text!, flags),
      })),
    next:
      next?.code && next.name && next.slug && next.opensAt
        ? {
            code: next.code,
            name: next.name,
            slug: next.slug,
            eyebrow: ui.drop.nextDropEyebrow(
              releaseLabel(next.opensAt, flags, now, 'dayMonthYear') || ui.display.comingSoon,
            ),
          }
        : null,
    prev:
      prev?.code && prev.name && prev.slug
        ? { code: prev.code, name: prev.name, slug: prev.slug }
        : null,
    seo: {
      title: d.seo?.title || `NEVMA Style - ${d.code}`,
      description: d.seo?.description,
      noindex: d.seo?.noindex,
    },
  };
}

export async function loadDrop(
  slug: string,
  cookieHeader: string | null,
): Promise<DropPageData | null> {
  const now = nowMs();
  if (!sanityConfigured()) return null;

  try {
    const [raw, flags] = await Promise.all([
      sanityFetch<RawDrop>(dropQuery, { slug }),
      getDisplayFlags(),
    ]);
    if (!raw.drop) return null;
    const handles = (raw.drop.pieces || [])
      .map((p) => p.handle)
      .filter(Boolean) as string[];
    const provider = createCommerceProvider({
      fixtureFlags: fixtureFlagsFromCookie(cookieHeader),
    });
    const pieces = await provider.getPieces(handles);
    return mapDrop(raw, commerceMap(pieces), now, flags);
  } catch {
    return null;
  }
}

/** Prefer the latest opened drop; else the soonest upcoming. */
export async function currentDropSlug(): Promise<string | null> {
  if (!sanityConfigured()) return 'style-001';
  try {
    const now = new Date(nowMs()).toISOString();
    const row = await sanityFetch<{ slug?: string } | null>(
      `coalesce(
        *[_type == "drop" && opensAt <= $now] | order(opensAt desc)[0]{ "slug": slug.current },
        *[_type == "drop" && opensAt > $now] | order(opensAt asc)[0]{ "slug": slug.current }
      )`,
      { now },
    );
    return row?.slug || null;
  } catch {
    return 'style-001';
  }
}
