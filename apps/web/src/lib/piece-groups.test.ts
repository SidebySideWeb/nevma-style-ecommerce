import { describe, expect, it } from 'vitest';
import {
  collapseByGroup,
  destinationChipLabel,
  fillRelatedRow,
  destinationFromHandle,
  destinationFromReference,
  destinationFromShopifyTitle,
  guessDestination,
  pickListingPiece,
  planPieceGroups,
  sortByDestination,
  type GroupMember,
} from './piece-groups';

function member(partial: Partial<GroupMember> & { handle: string }): GroupMember {
  return {
    id: partial.id || partial.handle,
    number: partial.number ?? 1,
    title: partial.title || partial.handle,
    visible: partial.visible ?? true,
    state: partial.state || 'available',
    groupId: partial.groupId,
    featuredHandle: partial.featuredHandle,
    destination: partial.destination,
    priceAmount: partial.priceAmount,
    ...partial,
  };
}

describe('destination bootstrap', () => {
  it('reads brackets in the Shopify title', () => {
    expect(destinationFromShopifyTitle('Hoodie · Black (New York)')).toBe('New York');
  });

  it('matches a known destination in the handle', () => {
    expect(destinationFromHandle('hoodie-black-new-york')).toBe('New York');
    expect(destinationFromHandle('hoodie-black-dubai')).toBe('Dubai');
  });

  it('maps airport codes in the reference', () => {
    expect(destinationFromReference('NS-001-HD-EWR-ORG')).toBe('New York');
    expect(destinationFromReference('NS-001-HD-DXB-BLK')).toBe('Dubai');
    expect(destinationFromReference('NS-001-HD-JMK-BLK')).toBe('Mykonos');
    expect(destinationFromReference('NS-001-HD-IBZ-BLK')).toBe('Ibiza');
    expect(destinationFromReference('NS-001-HD-LHR-BLK')).toBe('London');
    expect(destinationFromReference('NS-001-HD-ATH-BLK')).toBe('Athens');
  });

  it('leaves destination empty when nothing matches', () => {
    expect(guessDestination({ handle: 'hoodie-black', shopifyTitle: 'Hoodie · Black' })).toEqual({
      destination: '',
      source: null,
    });
  });

  it('prefers Shopify title, then handle, then reference', () => {
    expect(
      guessDestination({
        shopifyTitle: 'Hoodie (Dubai)',
        handle: 'hoodie-new-york',
        reference: 'NS-EWR',
      }).source,
    ).toBe('shopify-title');
    expect(guessDestination({ handle: 'hoodie-mykonos', reference: 'NS-EWR' }).source).toBe('handle');
    expect(guessDestination({ handle: 'hoodie-black', reference: 'NS-IBZ' }).source).toBe('reference');
  });
});

describe('destination order', () => {
  it('uses the fixed list, then alphabetically', () => {
    const ordered = sortByDestination(
      [{ d: 'Ibiza' }, { d: 'Paris' }, { d: 'New York' }, { d: 'Athens' }, { d: 'Dubai' }, { d: 'Mykonos' }],
      (x) => x.d,
    );
    expect(ordered.map((x) => x.d)).toEqual(['New York', 'Dubai', 'Mykonos', 'Ibiza', 'Athens', 'Paris']);
  });
});

describe('chip fallback', () => {
  it('uses destination, then brackets, then the full title', () => {
    expect(destinationChipLabel('Ibiza', 'Hoodie (New York)')).toBe('Ibiza');
    expect(destinationChipLabel('', 'Hoodie (New York)')).toBe('New York');
    expect(destinationChipLabel('', 'Hoodie · Black')).toBe('Hoodie · Black');
  });
});

describe('planPieceGroups', () => {
  it('groups by category and colour, case-insensitive', () => {
    const plan = planPieceGroups([
      {
        id: '1',
        title: 'A',
        handle: 'a-new-york',
        category: 'Hoodie',
        colour: 'Black',
        collection: 'Concrete Dreams',
        shopifyTitle: 'A (New York)',
      },
      {
        id: '2',
        title: 'B',
        handle: 'b-dubai',
        category: ' hoodie ',
        colour: ' black ',
        collection: 'Concrete Dreams',
        shopifyTitle: 'B (Dubai)',
      },
      {
        id: '3',
        title: 'C',
        handle: 'c',
        category: 'Tee',
        colour: 'White',
        collection: 'Definition',
      },
    ]);
    expect(plan.groups).toHaveLength(1);
    expect(plan.groups[0]!.title).toBe('Concrete Dreams · Hoodie · Black');
    expect(plan.groups[0]!.members.map((m) => m.destination)).toEqual(['New York', 'Dubai']);
    expect(plan.singles).toHaveLength(1);
  });
});

describe('pickListingPiece', () => {
  const now = Date.parse('2026-12-22T10:00:00Z');
  const members = [
    member({ handle: 'ny', number: 1, groupId: 'g', state: 'sold-out' }),
    member({ handle: 'dxb', number: 2, groupId: 'g', state: 'available' }),
    member({ handle: 'jmk', number: 3, groupId: 'g', state: 'upcoming' }),
  ];

  it('uses featured when it is visible', () => {
    const picked = pickListingPiece({ id: 'g', featuredHandle: 'ny', members }, now);
    expect(picked?.handle).toBe('ny');
  });

  it('skips a hidden featured piece', () => {
    const hidden = members.map((m) => (m.handle === 'ny' ? { ...m, visible: false } : m));
    const picked = pickListingPiece({ id: 'g', featuredHandle: 'ny', members: hidden }, now);
    expect(picked?.handle).not.toBe('ny');
    expect(['dxb', 'jmk']).toContain(picked?.handle);
  });

  it('is stable for the same UTC day', () => {
    const a = pickListingPiece({ id: 'g', members }, now);
    const b = pickListingPiece({ id: 'g', members }, now + 3_600_000);
    expect(a?.handle).toBe(b?.handle);
  });

  it('prefers available or upcoming over sold out', () => {
    const picked = pickListingPiece({ id: 'g', members }, now);
    expect(picked?.state).not.toBe('sold-out');
  });
});

describe('listing de-duplication and filters', () => {
  const now = Date.parse('2026-12-22T10:00:00Z');
  const rows = [{ handle: 'ny' }, { handle: 'dxb' }, { handle: 'tee' }];
  const meta = new Map<string, GroupMember>([
    ['ny', member({ handle: 'ny', number: 1, groupId: 'g', state: 'sold-out' })],
    ['dxb', member({ handle: 'dxb', number: 2, groupId: 'g', state: 'available' })],
    ['tee', member({ handle: 'tee', number: 3, state: 'available' })],
  ]);

  it('shows one card per group on a listing', () => {
    const { rows: out } = collapseByGroup(rows, meta, now);
    expect(out.map((r) => r.handle).includes('tee')).toBe(true);
    expect(out.filter((r) => r.handle === 'ny' || r.handle === 'dxb')).toHaveLength(1);
  });

  it('keeps a group when any member matches the filter', () => {
    const { rows: out } = collapseByGroup(rows, meta, now, (m) => m.state === 'available');
    const grouped = out.find((r) => r.handle === 'ny' || r.handle === 'dxb');
    expect(grouped?.handle).toBe('dxb');
  });
});

describe('fillRelatedRow', () => {
  const now = Date.parse('2026-12-22T10:00:00Z');
  const current = {
    handle: 'tee-ibiza-white',
    groupId: 'tees-white',
    destination: 'Ibiza',
    category: 'Tees',
    colour: 'White',
    dropSlug: 'style-001',
    number: 4,
    state: 'upcoming' as const,
  };
  const catalog = [
    current,
    {
      handle: 'tee-mykonos-white',
      groupId: 'tees-white',
      destination: 'Mykonos',
      category: 'Tees',
      colour: 'White',
      dropSlug: 'style-001',
      number: 2,
      state: 'upcoming' as const,
    },
    {
      handle: 'tee-ibiza-black',
      groupId: 'tees-black',
      destination: 'Ibiza',
      category: 'Tees',
      colour: 'Black',
      dropSlug: 'style-001',
      number: 14,
      state: 'upcoming' as const,
    },
    {
      handle: 'hoodie-ny-black',
      groupId: 'hoodies-black',
      destination: 'New York',
      category: 'Hoodies',
      colour: 'Black',
      dropSlug: 'style-001',
      number: 1,
      state: 'upcoming' as const,
    },
    {
      handle: 'hoodie-ibiza-black',
      groupId: 'hoodies-black',
      destination: 'Ibiza',
      category: 'Hoodies',
      colour: 'Black',
      dropSlug: 'style-001',
      number: 4,
      state: 'upcoming' as const,
    },
    {
      handle: 'tee-plain-black',
      destination: '',
      category: 'Tees',
      colour: 'Black',
      dropSlug: 'style-001',
      number: 8,
      state: 'upcoming' as const,
    },
    {
      handle: 'scarf-orange',
      destination: '',
      category: 'Scarves',
      colour: 'Orange',
      dropSlug: 'style-001',
      number: 5,
      state: 'sold-out' as const,
    },
    {
      handle: 'scarf-aqua',
      destination: '',
      category: 'Scarves',
      colour: 'Aqua',
      dropSlug: 'style-001',
      number: 7,
      state: 'upcoming' as const,
    },
    {
      handle: 'other-drop',
      destination: '',
      category: 'Caps',
      colour: 'Sand',
      dropSlug: 'style-002',
      number: 20,
      state: 'available' as const,
    },
  ];

  it('fills in destination, category, drop, then newest order', () => {
    const filled = fillRelatedRow({
      current,
      curatedHandles: ['tee-mykonos-white', 'tee-plain-black'],
      catalog,
      count: 4,
      now,
    });
    expect(filled.map((p) => p.handle)).toEqual([
      'tee-plain-black',
      'tee-ibiza-black',
      'hoodie-ibiza-black',
      'scarf-aqua',
    ]);
  });

  it('always fills the designed count and never repeats a group', () => {
    const filled = fillRelatedRow({
      current,
      curatedHandles: ['tee-mykonos-white'],
      catalog,
      count: 2,
      now,
    });
    expect(filled).toHaveLength(2);
    expect(filled.map((p) => p.handle)).toEqual(['tee-ibiza-black', 'hoodie-ibiza-black']);
    expect(filled.some((p) => p.groupId === 'tees-white')).toBe(false);
  });

  it('prefers available or upcoming over sold out', () => {
    const filled = fillRelatedRow({
      current,
      curatedHandles: [],
      catalog,
      count: 5,
      now,
    });
    expect(filled.map((p) => p.handle)).not.toContain('scarf-orange');
    expect(filled.every((p) => p.state !== 'sold-out')).toBe(true);
  });
});
