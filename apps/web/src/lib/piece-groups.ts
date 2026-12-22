import { ui } from '../content/ui';
import type { EditionState } from './commerce/types';

export const KNOWN_DESTINATIONS = [
  'New York',
  'Dubai',
  'Mykonos',
  'Ibiza',
  'London',
  'Athens',
  'Paris',
  'Milan',
  'Tokyo',
  'Los Angeles',
  'Miami',
  'Barcelona',
] as const;

const HANDLE_ALIASES: Record<string, string> = {
  'new-york': 'New York',
  newyork: 'New York',
  nyc: 'New York',
  dubai: 'Dubai',
  mykonos: 'Mykonos',
  ibiza: 'Ibiza',
  london: 'London',
  athens: 'Athens',
  paris: 'Paris',
  milan: 'Milan',
  tokyo: 'Tokyo',
  'los-angeles': 'Los Angeles',
  losangeles: 'Los Angeles',
  miami: 'Miami',
  barcelona: 'Barcelona',
};

const AIRPORT_DESTINATION: Record<string, string> = {
  JFK: 'New York',
  EWR: 'New York',
  LGA: 'New York',
  DXB: 'Dubai',
  JMK: 'Mykonos',
  IBZ: 'Ibiza',
  LHR: 'London',
  LGW: 'London',
  LDN: 'London',
  ATH: 'Athens',
};

export type DestinationSource = 'shopify-title' | 'handle' | 'reference' | null;

export type DestinationGuess = {
  destination: string;
  source: DestinationSource;
};

export type PlanPiece = {
  id: string;
  title: string;
  handle: string;
  category: string;
  colour: string;
  collection?: string;
  shopifyTitle?: string;
  reference?: string;
  destination?: string;
  groupId?: string;
};

export type PlannedMember = {
  id: string;
  title: string;
  handle: string;
  destination: string;
  destinationSource: DestinationSource | 'existing';
  needsDestination: boolean;
};

export type PlannedGroup = {
  key: string;
  title: string;
  members: PlannedMember[];
};

export type GroupMember = {
  id: string;
  handle: string;
  number: number;
  destination?: string;
  title: string;
  groupId?: string | null;
  groupTitle?: string | null;
  featuredId?: string | null;
  featuredHandle?: string | null;
  visible: boolean;
  state: EditionState;
  priceAmount?: string | null;
};

function norm(value: string | undefined | null): string {
  return (value || '').trim().toLowerCase();
}

function titleCaseDestination(raw: string): string {
  const hit = KNOWN_DESTINATIONS.find((d) => d.toLowerCase() === raw.trim().toLowerCase());
  return hit || raw.trim();
}

export function destinationFromShopifyTitle(title?: string | null): string | null {
  const m = (title || '').match(/\(([^)]+)\)/);
  const inner = m?.[1]?.trim();
  return inner ? titleCaseDestination(inner) : null;
}

export function destinationFromHandle(handle?: string | null): string | null {
  const h = norm(handle).replace(/_/g, '-');
  if (!h) return null;
  const aliases = Object.keys(HANDLE_ALIASES).sort((a, b) => b.length - a.length);
  for (const alias of aliases) {
    const re = new RegExp(`(?:^|-)${alias.replace(/-/g, '[-]?')}(?:-|$)`);
    if (re.test(h) || h === alias) return HANDLE_ALIASES[alias]!;
  }
  return null;
}

export function destinationFromReference(reference?: string | null): string | null {
  const parts = (reference || '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  for (const part of parts) {
    if (AIRPORT_DESTINATION[part]) return AIRPORT_DESTINATION[part]!;
  }
  return null;
}

/** Fill an empty destination from Shopify title, handle, then reference. */
export function guessDestination(piece: {
  destination?: string | null;
  shopifyTitle?: string | null;
  handle?: string | null;
  reference?: string | null;
}): DestinationGuess {
  const existing = piece.destination?.trim();
  if (existing) return { destination: existing, source: null };
  const fromTitle = destinationFromShopifyTitle(piece.shopifyTitle);
  if (fromTitle) return { destination: fromTitle, source: 'shopify-title' };
  const fromHandle = destinationFromHandle(piece.handle);
  if (fromHandle) return { destination: fromHandle, source: 'handle' };
  const fromRef = destinationFromReference(piece.reference);
  if (fromRef) return { destination: fromRef, source: 'reference' };
  return { destination: '', source: null };
}

function destinationRank(label: string): number {
  const i = ui.product.destinationOrder.findIndex((d) => d.toLowerCase() === label.trim().toLowerCase());
  return i === -1 ? ui.product.destinationOrder.length : i;
}

/** Fixed destination order, then A–Z for anything not in the list. */
export function compareDestinations(a?: string | null, b?: string | null): number {
  const left = (a || '').trim();
  const right = (b || '').trim();
  const rank = destinationRank(left) - destinationRank(right);
  return rank || left.localeCompare(right, 'en');
}

export function sortByDestination<T>(items: T[], label: (item: T) => string | null | undefined): T[] {
  return [...items].sort((a, b) => compareDestinations(label(a), label(b)));
}

/** Chip label: destination, else bracket text in the title, else the full title. */
export function destinationChipLabel(destination?: string | null, title?: string | null): string {
  const d = destination?.trim();
  if (d) return d;
  const fromTitle = destinationFromShopifyTitle(title);
  if (fromTitle) return fromTitle;
  return (title || '').trim();
}

export function groupKey(category: string, colour: string): string {
  return `${norm(category)}::${norm(colour)}`;
}

export function groupTitle(collection: string, category: string, colour: string): string {
  return [collection.trim(), category.trim(), colour.trim()].filter(Boolean).join(' · ');
}

export function planPieceGroups(pieces: PlanPiece[]): {
  groups: PlannedGroup[];
  singles: PlanPiece[];
  needsDestination: PlannedMember[];
} {
  const buckets = new Map<string, PlanPiece[]>();
  for (const piece of pieces) {
    const key = groupKey(piece.category, piece.colour);
    const list = buckets.get(key) || [];
    list.push(piece);
    buckets.set(key, list);
  }
  const groups: PlannedGroup[] = [];
  const singles: PlanPiece[] = [];
  const needsDestination: PlannedMember[] = [];
  for (const [key, members] of buckets) {
    if (members.length < 2) {
      singles.push(...members);
      continue;
    }
    const first = members[0]!;
    const planned: PlannedMember[] = members.map((m) => {
      const guess = guessDestination(m);
      const existing = Boolean(m.destination?.trim());
      const row: PlannedMember = {
        id: m.id,
        title: m.title,
        handle: m.handle,
        destination: existing ? m.destination!.trim() : guess.destination,
        destinationSource: existing ? 'existing' : guess.source,
        needsDestination: !(existing ? m.destination!.trim() : guess.destination),
      };
      if (row.needsDestination) needsDestination.push(row);
      return row;
    });
    groups.push({
      key,
      title: groupTitle(first.collection || '', first.category, first.colour),
      members: sortByDestination(planned, (m) => m.destination || m.title),
    });
  }
  groups.sort((a, b) => a.title.localeCompare(b.title));
  return { groups, singles, needsDestination };
}

export function utcDateKey(now: number | Date = Date.now()): string {
  const d = typeof now === 'number' ? new Date(now) : now;
  return d.toISOString().slice(0, 10);
}

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function stateRank(state: EditionState): number {
  if (state === 'available') return 0;
  if (state === 'last-piece') return 1;
  if (state === 'upcoming') return 2;
  return 3;
}

export function bestGroupState(states: EditionState[]): EditionState {
  return [...states].sort((a, b) => stateRank(a) - stateRank(b))[0] || 'sold-out';
}

export function pickListingPiece<T extends GroupMember>(
  group: { id: string; featuredHandle?: string | null; members: T[] },
  now: number | Date = Date.now(),
  prefer?: (member: T) => boolean,
): T | null {
  const members = group.members.filter((m) => m.handle);
  if (!members.length) return null;
  const featuredHandle = group.featuredHandle || members.find((m) => m.featuredHandle)?.featuredHandle;
  if (featuredHandle) {
    const featured = members.find((m) => m.handle === featuredHandle && m.visible);
    if (featured && (!prefer || prefer(featured))) return featured;
  }
  const preferred = prefer ? members.filter(prefer) : members;
  const poolBase = preferred.length ? preferred : members;
  const live = poolBase.filter((m) => m.visible && (m.state === 'available' || m.state === 'upcoming' || m.state === 'last-piece'));
  const pool = (live.length ? live : poolBase.filter((m) => m.visible)).slice();
  const use = pool.length ? pool : poolBase;
  use.sort((a, b) => a.number - b.number || a.handle.localeCompare(b.handle));
  const idx = hashSeed(`${group.id}|${utcDateKey(now)}`) % use.length;
  return use[idx] || use[0] || null;
}

export function collapseByGroup<T extends { handle: string }>(
  rows: T[],
  metaByHandle: Map<string, GroupMember>,
  now: number | Date = Date.now(),
  prefer?: (member: GroupMember) => boolean,
): { rows: T[]; membersByGroup: Map<string, GroupMember[]> } {
  const membersByGroup = new Map<string, GroupMember[]>();
  for (const row of rows) {
    const meta = metaByHandle.get(row.handle);
    const gid = meta?.groupId;
    if (!gid) continue;
    const list = membersByGroup.get(gid) || [];
    list.push(meta);
    membersByGroup.set(gid, list);
  }
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const meta = metaByHandle.get(row.handle);
    const gid = meta?.groupId;
    if (!gid || (membersByGroup.get(gid)?.length || 0) < 2) {
      out.push(row);
      continue;
    }
    if (seen.has(gid)) continue;
    seen.add(gid);
    const members = membersByGroup.get(gid) || [];
    const picked = pickListingPiece(
      { id: gid, featuredHandle: meta.featuredHandle, members },
      now,
      prefer,
    );
    const pickedRow = (picked && rows.find((r) => r.handle === picked.handle)) || row;
    out.push(pickedRow);
  }
  return { rows: out, membersByGroup };
}

export function destinationsLine(count: number): string {
  return count === 1 ? '1 destination' : `${count} destinations`;
}

export type GroupRawFields = {
  _id?: string;
  handle?: string;
  number?: number;
  title?: string;
  destination?: string;
  groupId?: string | null;
  groupTitle?: string | null;
  featuredId?: string | null;
  featuredHandle?: string | null;
  shopify?: { isDeleted?: boolean | null } | null;
};

export function toGroupMember(
  raw: GroupRawFields,
  state: EditionState,
  priceAmount?: string | null,
): GroupMember | null {
  if (!raw.handle) return null;
  return {
    id: raw._id || raw.handle,
    handle: raw.handle,
    number: raw.number ?? 0,
    destination: raw.destination,
    title: raw.title || '',
    groupId: raw.groupId,
    groupTitle: raw.groupTitle,
    featuredId: raw.featuredId,
    featuredHandle: raw.featuredHandle,
    visible: raw.shopify?.isDeleted !== true,
    state,
    priceAmount: priceAmount ?? null,
  };
}

export function groupPricesDiffer(members: GroupMember[]): boolean {
  const amounts = [
    ...new Set(
      members
        .map((m) => m.priceAmount)
        .filter((a): a is string => typeof a === 'string' && Number.parseFloat(a) > 0),
    ),
  ];
  return amounts.length > 1;
}

export function formatGroupPrice(
  pickedLabel: string | null,
  members: GroupMember[],
  format: (amount: string) => string,
  fromPrice: (price: string) => string,
): string | null {
  if (!pickedLabel) return pickedLabel;
  if (!groupPricesDiffer(members)) return pickedLabel;
  const min = minGroupPrice(members);
  return min ? fromPrice(format(min)) : pickedLabel;
}

export function minGroupPrice(members: GroupMember[]): string | null {
  const amounts = members
    .map((m) => m.priceAmount)
    .filter((a): a is string => typeof a === 'string' && Number.parseFloat(a) > 0)
    .sort((a, b) => Number.parseFloat(a) - Number.parseFloat(b));
  return amounts[0] || null;
}

export function siblingHandles(handle: string, metaByHandle: Map<string, GroupMember>): Set<string> {
  const meta = metaByHandle.get(handle);
  const gid = meta?.groupId;
  if (!gid) return new Set();
  const out = new Set<string>();
  for (const m of metaByHandle.values()) {
    if (m.groupId === gid && m.handle !== handle) out.add(m.handle);
  }
  return out;
}

export type RelatedPiece = {
  handle: string;
  groupId?: string | null;
  featuredHandle?: string | null;
  destination: string;
  category: string;
  colour: string;
  dropSlug: string;
  number: number;
  state: EditionState;
  visible?: boolean;
};

function relatedLive(state: EditionState): boolean {
  return state === 'available' || state === 'last-piece' || state === 'upcoming';
}

function sameText(a?: string | null, b?: string | null): boolean {
  return (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
}

function relatedGroupKey(p: RelatedPiece): string {
  return p.groupId || `solo:${p.handle}`;
}

function asGroupMember(p: RelatedPiece): GroupMember {
  return {
    id: p.handle,
    handle: p.handle,
    number: p.number,
    title: p.handle,
    destination: p.destination,
    groupId: p.groupId,
    featuredHandle: p.featuredHandle,
    visible: p.visible !== false,
    state: p.state,
  };
}

function pickRelatedFromGroup(
  members: RelatedPiece[],
  now: number | Date,
  exactDestination: string | null,
): RelatedPiece | null {
  if (!members.length) return null;
  if (exactDestination) {
    const match = members.filter((m) => sameText(m.destination, exactDestination));
    const liveMatch = match.filter((m) => relatedLive(m.state));
    const use = liveMatch.length ? liveMatch : match;
    if (use.length) {
      return [...use].sort((a, b) => b.number - a.number || a.handle.localeCompare(b.handle))[0] || null;
    }
  }
  const picked = pickListingPiece(
    {
      id: members[0]!.groupId || members[0]!.handle,
      featuredHandle: members.find((m) => m.featuredHandle)?.featuredHandle,
      members: members.map(asGroupMember),
    },
    now,
  );
  return members.find((m) => m.handle === picked?.handle) || members[0] || null;
}

/**
 * Keep curated Find more cards, then fill to `count` in the requested order.
 * One card per group, never the current group, prefer available/upcoming.
 */
export function fillRelatedRow(opts: {
  current: RelatedPiece;
  curatedHandles: string[];
  catalog: RelatedPiece[];
  count: number;
  now?: number | Date;
}): RelatedPiece[] {
  const now = opts.now ?? Date.now();
  const catalog = opts.catalog.filter((p) => p.handle && p.visible !== false);
  const byHandle = new Map(catalog.map((p) => [p.handle, p]));
  const membersByGroup = new Map<string, RelatedPiece[]>();
  for (const p of catalog) {
    if (!p.groupId) continue;
    const list = membersByGroup.get(p.groupId) || [];
    list.push(p);
    membersByGroup.set(p.groupId, list);
  }

  const currentGroup = opts.current.groupId || null;
  const usedGroups = new Set<string>(currentGroup ? [currentGroup] : []);
  const usedHandles = new Set<string>([opts.current.handle]);
  if (currentGroup) {
    for (const m of membersByGroup.get(currentGroup) || []) usedHandles.add(m.handle);
  }
  const out: RelatedPiece[] = [];

  const take = (piece: RelatedPiece | null | undefined): boolean => {
    if (!piece || out.length >= opts.count) return false;
    if (usedHandles.has(piece.handle)) return false;
    if (piece.groupId && usedGroups.has(piece.groupId)) return false;
    if (currentGroup && piece.groupId === currentGroup) return false;
    usedHandles.add(piece.handle);
    if (piece.groupId) usedGroups.add(piece.groupId);
    out.push(piece);
    return true;
  };

  for (const handle of opts.curatedHandles) {
    take(byHandle.get(handle));
    if (out.length >= opts.count) return out;
  }

  const fillTier = (
    pred: (p: RelatedPiece) => boolean,
    exactDestination: string | null,
    liveOnly: boolean,
  ) => {
    if (out.length >= opts.count) return;
    const pool = catalog.filter(
      (p) =>
        pred(p) &&
        !usedHandles.has(p.handle) &&
        (!p.groupId || !usedGroups.has(p.groupId)) &&
        (!liveOnly || relatedLive(p.state)),
    );
    const buckets = new Map<string, RelatedPiece[]>();
    for (const p of pool) {
      const key = relatedGroupKey(p);
      const list = buckets.get(key) || [];
      list.push(p);
      buckets.set(key, list);
    }
    const ranked = [...buckets.values()]
      .map((members) => pickRelatedFromGroup(members, now, exactDestination))
      .filter((p): p is RelatedPiece => Boolean(p))
      .sort((a, b) => b.number - a.number || a.handle.localeCompare(b.handle));
    for (const piece of ranked) {
      take(piece);
      if (out.length >= opts.count) return;
    }
  };

  const dest = opts.current.destination;
  const tiers: [(p: RelatedPiece) => boolean, string | null][] = [
    [
      (p) =>
        sameText(p.destination, dest) &&
        sameText(p.category, opts.current.category) &&
        !sameText(p.colour, opts.current.colour),
      dest,
    ],
    [(p) => sameText(p.destination, dest) && !sameText(p.category, opts.current.category), dest],
    [(p) => sameText(p.category, opts.current.category), null],
    [(p) => sameText(p.dropSlug, opts.current.dropSlug), null],
    [() => true, null],
  ];
  for (const liveOnly of [true, false]) {
    for (const [pred, exact] of tiers) fillTier(pred, exact, liveOnly);
  }
  return out;
}
