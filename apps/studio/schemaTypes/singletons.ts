import { defineArrayMember, defineField, defineType } from 'sanity';

const arr = (name: string, type: string, extra: Record<string, unknown> = {}) => defineField({ name, type: 'array', of: [defineArrayMember({ type })], ...extra });

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  groups: [{ name: 'bar', title: 'Announcement', default: true }, { name: 'nav', title: 'Navigation' }, { name: 'footer', title: 'Footer' }, { name: 'shop', title: 'Shop texts' }, { name: 'display', title: 'Display' }, { name: 'contact', title: 'Contact and links' }, { name: 'seo', title: 'SEO' }],
  fields: [
    defineField({ name: 'display', type: 'object', group: 'display', title: 'Display', fields: [
      defineField({ name: 'showDropDates', type: 'boolean', title: 'Show drop / release dates and countdowns', initialValue: false }),
      defineField({ name: 'showEditionNumbers', type: 'boolean', title: 'Show edition numbers (N°) and edition counts (Edition of 5, x left)', initialValue: false }),
      defineField({ name: 'showEditionFilm', type: 'boolean', title: "Show 'The art of the edition' film on product pages", initialValue: false }),
    ] }),
    defineField({ name: 'announcement', type: 'object', group: 'bar', fields: [
      defineField({ name: 'enabled', type: 'boolean', initialValue: true }),
      defineField({ name: 'drop', type: 'reference', to: [{ type: 'drop' }], description: 'Usually the next drop. The bar reads "STYLE 002 · Signal · drops Fri 4 Dec, 18:00 GMT" from it.' }),
      defineField({ name: 'linkLabel', type: 'string', initialValue: 'Get notified' }) ] }),
    arr('mainNav', 'linkItem', { group: 'nav', title: 'Main navigation' }),
    arr('menuExtra', 'linkItem', { group: 'nav', title: 'Phone menu, extra links', description: 'Added under the main links in the phone menu (design: Client care).' }),
    defineField({ name: 'footer', type: 'object', group: 'footer', fields: [
      defineField({ name: 'tagline', type: 'string', initialValue: 'Style · Limited by design' }),
      defineField({ name: 'newsletterPlaceholder', type: 'string' }), defineField({ name: 'newsletterButton', type: 'string' }),
      arr('links', 'linkItem', { description: 'Two columns, filled left to right in pairs.' }),
      defineField({ name: 'definition', type: 'object', fields: [defineField({ name: 'word', type: 'string' }), defineField({ name: 'pos', type: 'string' }), defineField({ name: 'lead', type: 'string' }), defineField({ name: 'meaning', type: 'string' })] }),
      defineField({ name: 'closingLine', type: 'string' }),
      arr('legalLinks', 'linkItem'),
      defineField({ name: 'paymentNote', type: 'string' }),
      defineField({ name: 'copyright', type: 'string', description: 'Use {year} for the current year.' }) ] }),
    defineField({ name: 'services', type: 'array', group: 'shop', title: 'Services strip (piece pages)', of: [defineArrayMember({ type: 'object', name: 'service', fields: [
      defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'string' }), defineField({ name: 'link', type: 'linkItem' })], preview: { select: { title: 'title', subtitle: 'text' } } })], validation: (r) => r.max(4) }),
    defineField({ name: 'pieceDefaults', type: 'object', group: 'shop', title: 'Piece page defaults', fields: [
      defineField({ name: 'editionText', type: 'productText', title: '"The edition" text' }), defineField({ name: 'deliveryText', type: 'text', rows: 3 }), defineField({ name: 'paymentText', type: 'text', rows: 3 }),
      defineField({ name: 'buyNote', type: 'string', title: 'Under the buy button' }), defineField({ name: 'deliveryLine', type: 'string' }),
      defineField({ name: 'keepExploring', type: 'array', of: [defineArrayMember({ type: 'object', name: 'exploreCard', fields: [defineField({ name: 'label', type: 'string' }), defineField({ name: 'href', type: 'string' }), defineField({ name: 'photo', type: 'photo' })], preview: { select: { title: 'label', media: 'photo.image' } } })], validation: (r) => r.max(3) }),
      defineField({
        name: 'filmDefault',
        type: 'object',
        title: 'Default film (product pages)',
        description: 'Used on every piece that has no film of its own. “The art of the edition / One number, written by hand”.',
        fields: [
          defineField({ name: 'eyebrow', type: 'string', initialValue: 'The art of the edition' }),
          defineField({ name: 'title', type: 'string', initialValue: 'One number, written by hand' }),
          defineField({ name: 'text', type: 'text', rows: 2 }),
          defineField({ name: 'caption', type: 'string', description: 'e.g. "[Film · 0:24, muted, captions on]"' }),
          defineField({ name: 'poster', type: 'photo' }),
          defineField({ name: 'video', type: 'file', title: 'Video', options: { accept: 'video/mp4,video/webm' } }),
          defineField({ name: 'captionsVtt', type: 'file', title: 'Captions (.vtt)', options: { accept: 'text/vtt' } }),
        ],
      }),
    ] }),
    defineField({ name: 'notify', type: 'object', group: 'shop', title: 'Notify-me texts', fields: [
      defineField({ name: 'homeNote', type: 'string' }), defineField({ name: 'letterOptIn', type: 'string' }), defineField({ name: 'privacyNote', type: 'string' }), defineField({ name: 'pieceDone', type: 'string' }) ] }),
    defineField({ name: 'clientCareEmail', type: 'string', group: 'contact' }),
    defineField({
      name: 'studioLine',
      type: 'productText',
      group: 'contact',
      title: 'Company details',
      description: 'Shown under Company Details on the Contact page. Paragraphs, small headings, lists, bold, italic and links.',
    }),
    defineField({ name: 'musicUrl', type: 'url', group: 'contact', title: 'NEVMA Music site' }),
    defineField({ name: 'momentsUrl', type: 'url', group: 'contact', title: 'NEVMA Moments page' }),
    defineField({ name: 'instagramUrl', type: 'url', group: 'contact' }),
    defineField({ name: 'seo', type: 'seo', group: 'seo' }),
  ],
  preview: { prepare: () => ({ title: 'Site settings' }) },
});

export const homePage = defineType({
  name: 'homePage',
  title: 'Home',
  type: 'document',
  groups: [{ name: 'hero', title: 'Hero', default: true }, { name: 'pieces', title: 'The pieces' }, { name: 'next', title: 'Next drop' }, { name: 'rules', title: 'Five. Then never again.' }, { name: 'story', title: 'Story teaser' }, { name: 'world', title: 'World of NEVMA' }, { name: 'seo', title: 'SEO' }],
  fields: [
    defineField({ name: 'hero', type: 'object', group: 'hero', fields: [
      defineField({ name: 'drop', type: 'reference', to: [{ type: 'drop' }], description: 'The current drop. The eyebrow and "x of 15 left" are worked out from it and Shopify.' }),
      defineField({ name: 'titleLines', type: 'array', of: [defineArrayMember({ type: 'string' })], description: 'One line each: "The word," / "worn."' }),
      defineField({ name: 'intro', type: 'text', rows: 3 }),
      defineField({ name: 'statSuffix', type: 'string', initialValue: 'numbered pieces left in this drop' }),
      defineField({ name: 'primaryLabel', type: 'string' }), defineField({ name: 'secondaryLabel', type: 'string' }),
      defineField({
        name: 'piece',
        type: 'reference',
        to: [{ type: 'piece' }],
        weak: true,
        title: 'Hero piece',
      }),
      defineField({ name: 'photo', type: 'photo', title: 'Hero photo (optional, else the piece photo)' }),
    ] }),
    defineField({ name: 'pieces', type: 'object', group: 'pieces', fields: [defineField({ name: 'title', type: 'string' }), defineField({ name: 'linkLabel', type: 'string' })] }),
    defineField({ name: 'next', type: 'object', group: 'next', fields: [
      defineField({ name: 'drop', type: 'reference', to: [{ type: 'drop' }] }), defineField({ name: 'background', type: 'photo' }),
      arr('teasers', 'photo', { description: 'Three veiled slots for the coming pieces (placeholder label used until photos are released).' }) ] }),
    defineField({ name: 'rules', type: 'object', group: 'rules', fields: [defineField({ name: 'title', type: 'string' }), defineField({ name: 'titleMuted', type: 'string' }), arr('items', 'titledText', { validation: (r: { max: (n: number) => unknown }) => r.max(4) })] }),
    defineField({ name: 'story', type: 'object', group: 'story', fields: [defineField({ name: 'photo', type: 'photo' }), defineField({ name: 'eyebrow', type: 'string' }), defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'text', rows: 3 }), defineField({ name: 'linkLabel', type: 'string' })] }),
    defineField({ name: 'world', type: 'object', group: 'world', fields: [
      defineField({ name: 'title', type: 'string' }), defineField({ name: 'titleMuted', type: 'string' }),
      defineField({ name: 'cards', type: 'array', validation: (r) => r.max(2), of: [defineArrayMember({ type: 'object', name: 'worldCard', fields: [
        defineField({ name: 'photo', type: 'photo' }), defineField({ name: 'label', type: 'string' }), defineField({ name: 'labelMuted', type: 'string' }),
        defineField({ name: 'text', type: 'text', rows: 2 }), defineField({ name: 'url', type: 'url' }), defineField({ name: 'ariaLabel', type: 'string' })], preview: { select: { title: 'labelMuted', media: 'photo.image' } } })] }) ] }),
    defineField({ name: 'seo', type: 'seo', group: 'seo' }),
  ],
  preview: { prepare: () => ({ title: 'Home' }) },
});

export const storyPage = defineType({
  name: 'storyPage',
  title: 'Story',
  type: 'document',
  fields: [
    defineField({ name: 'hero', type: 'object', fields: [defineField({ name: 'eyebrow', type: 'string' }), defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'text', rows: 2 }), defineField({ name: 'photo', type: 'photo' })] }),
    defineField({ name: 'belief', type: 'object', fields: [defineField({ name: 'eyebrow', type: 'string' }), defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'text', rows: 4 }), defineField({ name: 'photo', type: 'photo' })] }),
    defineField({ name: 'chapters', type: 'array', validation: (r) => r.max(2), of: [defineArrayMember({ type: 'object', name: 'chapter', fields: [
      defineField({ name: 'eyebrow', type: 'string' }), defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'lineText' }), defineField({ name: 'photo', type: 'photo' })], preview: { select: { title: 'title', subtitle: 'eyebrow' } } })] }),
    defineField({ name: 'process', type: 'object', fields: [defineField({ name: 'title', type: 'string' }), arr('steps', 'titledText')] }),
    defineField({ name: 'materials', type: 'object', fields: [defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'text', rows: 3 }),
      defineField({ name: 'items', type: 'array', of: [defineArrayMember({ type: 'object', name: 'material', fields: [defineField({ name: 'name', type: 'string' }), defineField({ name: 'source', type: 'string' })], preview: { select: { title: 'name', subtitle: 'source' } } })] }), defineField({ name: 'photo', type: 'photo' })] }),
    defineField({ name: 'pillars', type: 'object', fields: [defineField({ name: 'title', type: 'string' }),
      defineField({ name: 'items', type: 'array', validation: (r) => r.max(3), of: [defineArrayMember({ type: 'object', name: 'pillar', fields: [defineField({ name: 'label', type: 'string' }), defineField({ name: 'labelMuted', type: 'string' }), defineField({ name: 'text', type: 'string' }), defineField({ name: 'link', type: 'linkItem' }), defineField({ name: 'current', type: 'boolean', title: 'This site' })], preview: { select: { title: 'labelMuted' } } })] })] }),
    defineField({ name: 'closing', type: 'object', fields: [defineField({ name: 'title', type: 'string' }), defineField({ name: 'primaryLabel', type: 'string' }), defineField({ name: 'secondaryLabel', type: 'string' })] }),
    defineField({ name: 'seo', type: 'seo' }),
  ],
  preview: { prepare: () => ({ title: 'Story' }) },
});

export const clientCarePage = defineType({
  name: 'clientCarePage',
  title: 'Client care page',
  type: 'document',
  fields: [
    defineField({ name: 'eyebrow', type: 'string' }), defineField({ name: 'title', type: 'string' }),
    defineField({ name: 'faqTitle', type: 'string' }), defineField({ name: 'faqMeta', type: 'string' }), arr('faq', 'qa'),
    defineField({ name: 'contact', type: 'object', fields: [
      defineField({ name: 'title', type: 'string' }), defineField({ name: 'meta', type: 'string' }), defineField({ name: 'intro', type: 'text', rows: 2 }),
      defineField({ name: 'topics', type: 'array', of: [defineArrayMember({ type: 'string' })] }),
      defineField({ name: 'privacyNote', type: 'string' }), defineField({ name: 'sentMessage', type: 'string' }), defineField({ name: 'notifyEmail', type: 'string', title: 'Messages go to', description: 'Not shown on the site.' }) ] }),
    defineField({ name: 'seo', type: 'seo' }),
  ],
  preview: { prepare: () => ({ title: 'Client care page' }) },
});

export const shopPages = defineType({
  name: 'shopPages',
  title: 'Shop pages (bag, account, wishlist, all pieces)',
  type: 'document',
  groups: [{ name: 'pieces', title: 'All pieces', default: true }, { name: 'bag', title: 'Bag' }, { name: 'account', title: 'Sign in and account' }, { name: 'wishlist', title: 'Wishlist' }, { name: 'notFound', title: '404' }],
  fields: [
    defineField({ name: 'allPieces', type: 'object', group: 'pieces', fields: [defineField({ name: 'title', type: 'string' }), defineField({ name: 'intro', type: 'text', rows: 2 })] }),
    defineField({ name: 'bag', type: 'object', group: 'bag', fields: [
      defineField({ name: 'notHeldNote', type: 'string' }), defineField({ name: 'dutiesNote', type: 'string' }), defineField({ name: 'checkoutNote', type: 'string' }),
      defineField({ name: 'soldTitle', type: 'string', description: 'Use {piece}' }), defineField({ name: 'soldText', type: 'string' }),
      defineField({ name: 'emptyEyebrow', type: 'string' }), defineField({ name: 'emptyTitle', type: 'string' }), defineField({ name: 'emptyText', type: 'string', description: 'Use {drop}, {left}, {nextDrop}, {nextDate}' }),
      defineField({ name: 'drawerNote', type: 'string', description: 'Bag drawer after add. Use {leftWords}.' }) ] }),
    defineField({ name: 'account', type: 'object', group: 'account', fields: [
      defineField({ name: 'signInNote', type: 'string' }), defineField({ name: 'createNote', type: 'string' }),
      defineField({ name: 'benefitsTitle', type: 'string' }), arr('benefits', 'titledText'), defineField({ name: 'benefitsPhoto', type: 'photo' }),
      defineField({ name: 'deleteNote', type: 'string' }) ] }),
    defineField({ name: 'wishlist', type: 'object', group: 'wishlist', fields: [
      defineField({ name: 'title', type: 'string' }), defineField({ name: 'note', type: 'string' }),
      defineField({ name: 'guestTitle', type: 'string' }), defineField({ name: 'guestText', type: 'string' }), defineField({ name: 'guestCta', type: 'string' }) ] }),
    defineField({ name: 'notFound', type: 'object', group: 'notFound', fields: [defineField({ name: 'title', type: 'string' }), defineField({ name: 'text', type: 'string' })] }),
  ],
  preview: { prepare: () => ({ title: 'Shop pages' }) },
});

const cookieRo = { readOnly: true } as const;

export const cookieScan = defineType({
  name: 'cookieScan',
  title: 'Cookie scan',
  type: 'document',
  fields: [
    defineField({ name: 'scannedAt', type: 'datetime', title: 'Scanned at', ...cookieRo }),
    defineField({ name: 'siteUrl', type: 'string', title: 'Site URL', ...cookieRo }),
    defineField({
      name: 'status',
      type: 'string',
      ...cookieRo,
      options: { list: ['ok', 'needs review'] },
    }),
    defineField({ name: 'contentHash', type: 'string', hidden: true, ...cookieRo }),
    defineField({
      name: 'cookies',
      type: 'array',
      ...cookieRo,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'scannedCookie',
          fields: [
            defineField({ name: 'name', type: 'string', ...cookieRo }),
            defineField({ name: 'provider', type: 'string', ...cookieRo }),
            defineField({ name: 'purpose', type: 'string', ...cookieRo }),
            defineField({ name: 'category', type: 'string', ...cookieRo }),
            defineField({ name: 'duration', type: 'string', ...cookieRo }),
            defineField({ name: 'firstParty', type: 'boolean', ...cookieRo }),
          ],
          preview: { select: { title: 'name', subtitle: 'provider' } },
        }),
      ],
    }),
    defineField({
      name: 'unknown',
      type: 'array',
      ...cookieRo,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'unknownCookie',
          fields: [
            defineField({ name: 'name', type: 'string', ...cookieRo }),
            defineField({ name: 'domain', type: 'string', ...cookieRo }),
            defineField({ name: 'duration', type: 'string', ...cookieRo }),
            defineField({ name: 'pass', type: 'string', ...cookieRo }),
          ],
          preview: { select: { title: 'name', subtitle: 'domain' } },
        }),
      ],
    }),
    defineField({
      name: 'violations',
      type: 'array',
      ...cookieRo,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'cookieViolation',
          fields: [
            defineField({ name: 'name', type: 'string', ...cookieRo }),
            defineField({ name: 'category', type: 'string', ...cookieRo }),
            defineField({ name: 'provider', type: 'string', ...cookieRo }),
          ],
          preview: { select: { title: 'name', subtitle: 'category' } },
        }),
      ],
    }),
    defineField({
      name: 'overrides',
      title: 'Description overrides',
      type: 'array',
      description: 'Change the public purpose or duration for a cookie name without a code change.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'cookieOverride',
          fields: [
            defineField({ name: 'name', type: 'string', validation: (r) => r.required() }),
            defineField({ name: 'purpose', type: 'string' }),
            defineField({ name: 'duration', type: 'string' }),
          ],
          preview: { select: { title: 'name', subtitle: 'purpose' } },
        }),
      ],
    }),
    defineField({
      name: 'previous',
      type: 'object',
      ...cookieRo,
      fields: [
        defineField({ name: 'scannedAt', type: 'datetime', ...cookieRo }),
        defineField({ name: 'siteUrl', type: 'string', ...cookieRo }),
        defineField({ name: 'status', type: 'string', ...cookieRo }),
        defineField({ name: 'cookies', type: 'array', of: [defineArrayMember({ type: 'object', name: 'prevCookie', fields: [defineField({ name: 'name', type: 'string' })] })], ...cookieRo }),
        defineField({ name: 'unknown', type: 'array', of: [defineArrayMember({ type: 'object', name: 'prevUnknown', fields: [defineField({ name: 'name', type: 'string' })] })], ...cookieRo }),
        defineField({ name: 'violations', type: 'array', of: [defineArrayMember({ type: 'object', name: 'prevViolation', fields: [defineField({ name: 'name', type: 'string' })] })], ...cookieRo }),
      ],
    }),
  ],
  preview: { prepare: () => ({ title: 'Cookie scan' }) },
});

export const singletons = [siteSettings, homePage, storyPage, clientCarePage, shopPages, cookieScan];
