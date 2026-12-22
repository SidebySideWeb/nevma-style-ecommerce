import { defineArrayMember, defineField, defineType } from 'sanity';
import { GroupPiecesInput } from '../components/GroupPiecesInput';

const groups = [
  { name: 'main', title: 'Main', default: true },
  { name: 'details', title: 'Details' },
  { name: 'media', title: 'Photos and film' },
  { name: 'links', title: 'Related' },
  { name: 'phase1', title: 'If the shop is switched off' },
  { name: 'seo', title: 'SEO' },
];

export const drop = defineType({
  name: 'drop',
  title: 'Drop',
  type: 'document',
  groups: [{ name: 'main', title: 'Main', default: true }, { name: 'band', title: 'Definition band' }, { name: 'notes', title: 'Drop notes' }, { name: 'seo', title: 'SEO' }],
  fields: [
    defineField({ name: 'code', type: 'string', title: 'Code', description: 'e.g. STYLE 001', group: 'main', validation: (r) => r.required() }),
    defineField({ name: 'name', type: 'string', description: 'e.g. Definition', group: 'main', validation: (r) => r.required() }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'code' }, group: 'main', validation: (r) => r.required() }),
    defineField({ name: 'opensAt', type: 'datetime', title: 'Opens / released at', description: 'Drives "coming" vs "released", the countdown and the announcement bar. London time is shown on the site.', group: 'main', validation: (r) => r.required() }),
    defineField({
      name: 'showCountdown',
      type: 'boolean',
      title: 'Show countdown',
      description: 'When on, the home next-drop block and upcoming piece pages show the days/hours timer. Off by default.',
      group: 'main',
      initialValue: false,
    }),
    defineField({ name: 'collection', type: 'reference', to: [{ type: 'collection' }], weak: true, title: 'Shopify collection', description: 'Synced by Sanity Connect. The collection that holds this drop\'s products.', group: 'main' }),
    defineField({ name: 'shopifyCollectionHandle', type: 'string', title: 'Shopify collection handle', description: 'Used until the collection is synced and picked above.', group: 'main' }),
    defineField({ name: 'summary', type: 'text', rows: 3, title: 'Teaser text', description: 'Used on Home for the next drop.', group: 'main' }),
    defineField({ name: 'intro', type: 'lineText', title: 'Intro (drop page)', group: 'main' }),
    defineField({
      name: 'pieces',
      type: 'array',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'piece' }], weak: true })],
      description: 'In display order (N° 01, 02, 03). Weak so a piece can be unpublished or deleted without clearing this list first.',
      group: 'main',
    }),
    defineField({ name: 'definition', type: 'object', group: 'band', fields: [
      defineField({ name: 'word', type: 'string', initialValue: 'nevma' }), defineField({ name: 'pos', type: 'string', title: 'Part of speech', initialValue: 'noun' }),
      defineField({ name: 'meaning', type: 'text', rows: 2 }), defineField({ name: 'image', type: 'photo', title: 'Background' }) ] }),
    defineField({ name: 'notesIntro', type: 'text', rows: 2, group: 'notes' }),
    defineField({ name: 'notes', type: 'array', of: [defineArrayMember({ type: 'titledText' })], group: 'notes' }),
    defineField({ name: 'seo', type: 'seo', group: 'seo' }),
  ],
  orderings: [{ title: 'Newest first', name: 'opensDesc', by: [{ field: 'opensAt', direction: 'desc' }] }],
  preview: { select: { code: 'code', name: 'name', at: 'opensAt' }, prepare: ({ code, name, at }) => ({ title: `${code} · ${name}`, subtitle: at ? new Date(at).toUTCString() : '' }) },
});

export const pieceGroup = defineType({
  name: 'pieceGroup',
  title: 'Product group',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      type: 'string',
      description: 'e.g. "Concrete Dreams · Hoodie · Black"',
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'featured',
      type: 'reference',
      to: [{ type: 'piece' }],
      weak: true,
      title: 'Shown in listings',
      description: 'Shown in listings. Leave empty to pick one automatically.',
      validation: (r) =>
        r.custom(async (ref, ctx) => {
          if (!ref?._ref) return true;
          const groupId = ctx.document?._id?.replace(/^drafts\./, '');
          if (!groupId) return true;
          const piece = await ctx.getClient({ apiVersion: '2026-10-01' }).fetch<{ group?: string } | null>(
            '*[_id == $id || _id == $draft][0]{ "group": group._ref }',
            { id: ref._ref, draft: `drafts.${ref._ref}` },
          );
          return piece?.group === groupId || 'The featured piece must have this group set.';
        }),
    }),
    defineField({
      name: 'members',
      type: 'string',
      title: 'Pieces in this group',
      readOnly: true,
      components: { input: GroupPiecesInput },
    }),
  ],
  preview: {
    select: { title: 'title' },
    prepare: ({ title }) => ({ title: title || 'Product group', subtitle: 'Product group' }),
  },
});

export const piece = defineType({
  name: 'piece',
  title: 'Piece',
  type: 'document',
  groups,
  fields: [
    defineField({ name: 'title', type: 'string', description: 'Name · colour, e.g. "Definition Tee · White". Must match the Shopify product title.', group: 'main', validation: (r) => r.required() }),
    defineField({ name: 'product', type: 'reference', to: [{ type: 'product' }], weak: true, title: 'Shopify product', description: 'Pick the product synced by Sanity Connect. Price, sizes and stock always come from Shopify; nothing commercial is typed here.', group: 'main',
      validation: (r) => r.custom(async (ref, ctx) => {
        if (!ref?._ref) return 'Link the Shopify product once it exists (pieces of a coming drop may wait).';
        const handle = (ctx.document as { handle?: { current?: string } })?.handle?.current;
        const slug = await ctx.getClient({ apiVersion: '2026-10-01' }).fetch('*[_id == $id][0].store.slug.current', { id: ref._ref });
        return slug && handle && slug !== handle ? `Handle "${handle}" differs from the Shopify handle "${slug}". Copy the Shopify handle into the field below.` : true;
      }).warning() }),
    defineField({ name: 'handle', type: 'slug', title: 'Handle (URL)', description: 'Must equal the Shopify product handle. The URL is /pieces/<handle>. Filled before the product exists so the page can be built; the warning above flags any mismatch.', options: { source: 'title' }, group: 'main', validation: (r) => r.required() }),
    defineField({ name: 'number', type: 'number', title: 'N°', description: 'Archive number across all drops (01, 02, …).', group: 'main', validation: (r) => r.required().integer().min(1) }),
    defineField({ name: 'drop', type: 'reference', to: [{ type: 'drop' }], group: 'main', validation: (r) => r.required() }),
    defineField({
      name: 'opensAt',
      type: 'datetime',
      title: 'Opens (only if later than the drop)',
      description:
        'Leave empty to open with the drop. Set a later date and time (Athens time is shown) for a piece that opens on its own.',
      group: 'main',
      validation: (r) =>
        r
          .custom(async (value, ctx) => {
            if (!value) return true;
            const dropRef = (ctx.document as { drop?: { _ref?: string } })?.drop?._ref;
            if (!dropRef) return true;
            const dropOpens = await ctx
              .getClient({ apiVersion: '2026-10-01' })
              .fetch<string | null>('*[_id == $id][0].opensAt', { id: dropRef });
            if (!dropOpens) return true;
            if (new Date(String(value)).getTime() <= new Date(dropOpens).getTime()) {
              return 'This is not later than the drop, so it has no effect.';
            }
            return true;
          })
          .warning(),
    }),
    defineField({ name: 'category', type: 'reference', to: [{ type: 'category' }], group: 'main', validation: (r) => r.required() }),
    defineField({ name: 'colour', type: 'string', description: 'Shown as "Colour · WHITE".', group: 'main' }),
    defineField({
      name: 'group',
      type: 'reference',
      to: [{ type: 'pieceGroup' }],
      weak: true,
      title: 'Group',
      description:
        'Pieces with the same group show as one product with a choice between them (e.g. all black hoodies).',
      group: 'main',
      validation: (r) =>
        r
          .custom(async (ref, ctx) => {
            if (!ref?._ref) return true;
            const doc = ctx.document as {
              _id?: string;
              category?: { _ref?: string };
              colour?: string;
            };
            const id = doc._id?.replace(/^drafts\./, '');
            const siblings = await ctx.getClient({ apiVersion: '2026-10-01' }).fetch<
              { category?: string; colour?: string }[]
            >(
              '*[_type == "piece" && group._ref == $gid && !(_id in [$id, $draft])]{ "category": category._ref, colour }',
              { gid: ref._ref, id, draft: `drafts.${id}` },
            );
            const cat = doc.category?._ref;
            const colour = (doc.colour || '').trim().toLowerCase();
            const mismatch = (siblings || []).some(
              (s) =>
                (cat && s.category && s.category !== cat) ||
                (colour && (s.colour || '').trim().toLowerCase() && (s.colour || '').trim().toLowerCase() !== colour),
            );
            return mismatch
              ? 'Pieces in the same group should share the same category and colour.'
              : true;
          })
          .warning(),
    }),
    defineField({
      name: 'destination',
      type: 'string',
      title: 'Destination',
      description: 'Shown as the choice on the product page, e.g. New York. Needed when the piece has a group.',
      group: 'main',
      validation: (r) => [
        r.custom((value, ctx) => {
          const group = (ctx.document as { group?: { _ref?: string } })?.group?._ref;
          if (group && !String(value || '').trim()) return 'Needed when the piece has a group.';
          return true;
        }).warning(),
        r.custom(async (value, ctx) => {
          const dest = String(value || '').trim().toLowerCase();
          const doc = ctx.document as { _id?: string; group?: { _ref?: string } };
          const gid = doc.group?._ref;
          if (!dest || !gid) return true;
          const id = doc._id?.replace(/^drafts\./, '');
          const clash = await ctx.getClient({ apiVersion: '2026-10-01' }).fetch<number>(
            'count(*[_type == "piece" && group._ref == $gid && lower(destination) == $dest && !(_id in [$id, $draft])])',
            { gid, dest, id, draft: `drafts.${id}` },
          );
          return clash > 0 ? 'Two pieces in the same group cannot share a destination.' : true;
        }),
      ],
    }),
    defineField({ name: 'swatch', type: 'string', description: 'Hex for the colour swatch, e.g. #F7F6F2.', group: 'main' }),
    defineField({
      name: 'otherColours',
      type: 'array',
      title: 'Other colourways',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'piece' }], weak: true })],
      description: 'Shown as extra swatches (each colourway is its own piece and Shopify product). Weak so colourways can be deleted independently.',
      group: 'main',
    }),
    defineField({ name: 'reference', type: 'string', description: 'e.g. NS-001-TEE-WHT', group: 'main' }),
    defineField({ name: 'cardStory', type: 'text', rows: 2, title: 'Short story (cards)', description: 'One or two lines used on the drop and category pages.', group: 'main' }),
    defineField({ name: 'lead', type: 'text', rows: 3, title: 'About · first paragraph', group: 'details' }),
    defineField({ name: 'body', type: 'text', rows: 4, title: 'About · second paragraph', group: 'details' }),
    defineField({ name: 'facts', type: 'array', of: [defineArrayMember({ type: 'string' })], title: 'Facts list', group: 'details' }),
    defineField({
      name: 'sizeFitText',
      type: 'productText',
      title: 'Size and fit · text',
      description: 'Fit notes, model size, how it runs. Shown above the size table.',
      group: 'details',
    }),
    defineField({
      name: 'sizeGuide',
      type: 'sizeGuide',
      description: 'Optional measurements table. Sizes must match the Shopify size names. Leave the rows empty if you only need text.',
      group: 'details',
    }),
    defineField({
      name: 'careText',
      type: 'productText',
      title: 'Care',
      description: 'Composition and care instructions. Use bullets for each instruction.',
      group: 'details',
    }),
    defineField({
      name: 'care',
      type: 'text',
      rows: 2,
      title: 'Care (old plain text, being replaced)',
      group: 'details',
      hidden: ({ document }) => !document?.care,
      readOnly: true,
    }),
    defineField({
      name: 'editionText',
      type: 'productText',
      title: '"The edition" text',
      description: 'Leave empty to use the default from Site settings.',
      group: 'details',
    }),
    defineField({
      name: 'editionSize',
      type: 'number',
      title: 'Edition size',
      description: 'Total pieces in this colourway, across all sizes. Leave empty to hide edition counts.',
      group: 'details',
      validation: (r) => r.integer().min(1),
    }),
    defineField({ name: 'gallery', type: 'array', of: [defineArrayMember({ type: 'photo' })], description: 'Three slots in the design. The first photo is also the card image.', group: 'media', validation: (r) => r.min(1) }),
    defineField({ name: 'cardPhoto', type: 'photo', title: 'Card photo (optional)', description: 'Overrides the first gallery photo on cards.', group: 'media' }),
    defineField({ name: 'film', type: 'object', group: 'media', fields: [
      defineField({ name: 'eyebrow', type: 'string', initialValue: 'The art of the edition' }), defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'text', rows: 2 }),
      defineField({ name: 'video', type: 'file', options: { accept: 'video/mp4,video/webm' } }), defineField({ name: 'poster', type: 'photo' }),
      defineField({ name: 'caption', type: 'string', description: 'e.g. "[Film · 0:24, muted, captions on]" until the film exists.' }),
      defineField({ name: 'captionsVtt', type: 'file', title: 'Captions (.vtt)', options: { accept: 'text/vtt' } }) ] }),
    defineField({ name: 'wearWith', type: 'object', group: 'links', fields: [
      defineField({ name: 'photo', type: 'photo', title: 'Styled photo' }),
      defineField({
        name: 'pieces',
        type: 'array',
        of: [defineArrayMember({ type: 'reference', to: [{ type: 'piece' }], weak: true })],
        validation: (r) => r.max(2),
      }),
    ] }),
    defineField({ name: 'phase1State', type: 'string', title: 'State if the shop is switched off', description: 'Only used when COMMERCE_ENABLED is false (emergency switch). Normally the state comes from Shopify stock and the drop date.', group: 'phase1',
      options: { list: ['available', 'last-piece', 'sold-out', 'upcoming'], layout: 'radio' }, initialValue: 'upcoming' }),
    defineField({ name: 'seo', type: 'seo', group: 'seo' }),
  ],
  orderings: [{ title: 'N°, newest first', name: 'numDesc', by: [{ field: 'number', direction: 'desc' }] }],
  preview: {
    select: {
      title: 'title',
      n: 'number',
      drop: 'drop.code',
      media: 'gallery.0.image',
      status: 'product.store.status',
      opensAt: 'opensAt',
    },
    prepare: ({ title, n, drop, media, status, opensAt }) => {
      const future = opensAt && new Date(String(opensAt)).getTime() > Date.now();
      const subtitle = future
        ? `Opens ${new Date(String(opensAt)).toUTCString()}`
        : `N° ${String(n ?? '').padStart(2, '0')} · ${drop ?? ''}${status ? ' · Shopify ' + String(status).toLowerCase() : ' · not linked to Shopify'}`;
      return { title, subtitle, media };
    },
  },
});

export const category = defineType({
  name: 'category',
  title: 'Category',
  type: 'document',
  fields: [
    defineField({ name: 'name', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'name' }, validation: (r) => r.required() }),
    defineField({ name: 'order', type: 'number', validation: (r) => r.required().integer() }),
    defineField({ name: 'intro', type: 'text', rows: 2 }),
    defineField({ name: 'comingText', type: 'text', rows: 2, title: 'Text for the coming piece', description: 'Shown when the category has no live piece yet, e.g. "A heavy cotton overshirt with … Five pieces."' }),
    defineField({ name: 'seo', type: 'seo' }),
  ],
  orderings: [{ title: 'Order', name: 'order', by: [{ field: 'order', direction: 'asc' }] }],
  preview: { select: { title: 'name', subtitle: 'slug.current' } },
});

export const infoPage = defineType({
  name: 'infoPage',
  title: 'Policy or legal page',
  type: 'document',
  fields: [
    defineField({ name: 'title', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'title' }, description: 'shipping, returns (client care) · terms, privacy, cookies (legal)', validation: (r) => r.required() }),
    defineField({ name: 'section', type: 'string', options: { list: [{ title: 'Client care', value: 'care' }, { title: 'Legal', value: 'legal' }], layout: 'radio' }, validation: (r) => r.required() }),
    defineField({ name: 'order', type: 'number', validation: (r) => r.required() }),
    defineField({ name: 'meta', type: 'string', description: 'Line under the title, e.g. "Updated 1 December 2026".' }),
    defineField({ name: 'body', type: 'prose' }),
    defineField({ name: 'seo', type: 'seo' }),
  ],
  orderings: [{ title: 'Section, order', name: 'sec', by: [{ field: 'section', direction: 'asc' }, { field: 'order', direction: 'asc' }] }],
  preview: { select: { title: 'title', subtitle: 'section' } },
});

export const documents = [drop, piece, pieceGroup, category, infoPage];
