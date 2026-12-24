import { sanityConfigured, sanityFetch } from './sanity/client';
import { careQuery } from './sanity/queries';
import { proseToHtml, renderProductText } from './sanity/prose';
import {
  productTextToParagraph,
  resolveProductText,
  singlePlainParagraph,
} from './sanity/product-text';
import { cookieSettingsButton, type CookieScanDoc } from './cookie-scan';
import type { ProductText, Prose } from './sanity/types';
import { getDisplayFlags, visibleSiteCopy } from './display';
import { ui } from '../content/ui';

export type CareKind = 'prose' | 'faq' | 'contact';

export type CareNavItem = {
  label: string;
  href: string;
  current: boolean;
  group: 'care' | 'legal';
};

export type CareFaqItem = { q: string; a: string };

export type CarePageData = {
  kind: CareKind;
  eyebrow: string;
  title: string;
  docTitle: string;
  meta: string;
  nav: CareNavItem[];
  bodyHtml: string;
  faq: CareFaqItem[];
  contact: {
    intro: string;
    topics: string[];
    selectedTopic: string;
    privacyNote: string;
    sentMessage: string;
    sent: boolean;
    studioHtml: string;
    studioPlain: string | null;
    nameDefault?: string;
    emailDefault?: string;
    orderDefault?: string;
    messageDefault?: string;
    reference?: string;
  } | null;
  seo: { title?: string; description?: string; noindex?: boolean };
};

const CARE_ROUTES: { slug: string; label: string; href: string; kind: CareKind }[] = [
  { slug: 'shipping', label: ui.care.shipping, href: '/client-care/shipping', kind: 'prose' },
  { slug: 'returns', label: ui.care.returns, href: '/client-care/returns', kind: 'prose' },
  { slug: 'faq', label: ui.care.questions, href: '/client-care/faq', kind: 'faq' },
  { slug: 'contact', label: ui.care.contact, href: '/client-care/contact', kind: 'contact' },
];

const LEGAL_ROUTES: { slug: string; label: string; href: string }[] = [
  { slug: 'terms', label: ui.care.terms, href: '/legal/terms' },
  { slug: 'privacy', label: ui.care.privacy, href: '/legal/privacy' },
  { slug: 'cookies', label: ui.care.cookies, href: '/legal/cookies' },
];

export function parseCareSlug(
  section: 'care' | 'legal',
  slug: string,
): { slug: string; kind: CareKind; href: string } | null {
  if (section === 'care') {
    const row = CARE_ROUTES.find((r) => r.slug === slug);
    return row ? { slug: row.slug, kind: row.kind, href: row.href } : null;
  }
  const row = LEGAL_ROUTES.find((r) => r.slug === slug);
  return row ? { slug: row.slug, kind: 'prose', href: row.href } : null;
}

type RawCare = {
  care?: {
    eyebrow?: string;
    title?: string;
    faqTitle?: string;
    faqMeta?: string;
    faq?: { q?: string; a?: string }[];
    contact?: {
      title?: string;
      meta?: string;
      intro?: string;
      topics?: string[];
      privacyNote?: string;
      sentMessage?: string;
    };
    seo?: { title?: string; description?: string };
  } | null;
  page?: {
    title?: string;
    meta?: string;
    body?: Prose;
    seo?: { title?: string; description?: string };
  } | null;
  cookieScan?: CookieScanDoc | null;
  nav?: {
    care?: { title?: string; slug?: string; order?: number }[] | null;
    legal?: { title?: string; slug?: string; order?: number }[] | null;
  } | null;
};

type InfoNavRow = { title?: string; slug?: string; order?: number };

const CARE_LABELS: Record<string, string> = {
  shipping: ui.care.shipping,
  returns: ui.care.returns,
};

const LEGAL_LABELS: Record<string, string> = {
  terms: ui.care.terms,
  privacy: ui.care.privacy,
  cookies: ui.care.cookies,
};

function pathOf(href: string): string {
  return (href.split(/[?#]/)[0] || '').replace(/\/$/, '') || '/';
}

export function withCookieSettings(slug: string, html: string): string {
  if (slug !== 'cookies' || html.includes('data-consent-open')) return html;
  return `${html}\n${cookieSettingsButton()}`;
}

export function isCarePath(href: string): boolean {
  const path = pathOf(href);
  return path.startsWith('/client-care/') || path.startsWith('/legal/');
}

function orderedPages(rows: InfoNavRow[] | null | undefined): InfoNavRow[] {
  return [...(rows || [])]
    .filter((row) => row.slug)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Sidebar links for published policy pages, plus FAQ and Contact when the client-care page is published. */
export function buildCareNav(input: {
  carePublished: boolean;
  carePages?: InfoNavRow[] | null;
  legalPages?: InfoNavRow[] | null;
  section: 'care' | 'legal';
  slug: string;
}): CareNavItem[] {
  const items: CareNavItem[] = [];
  for (const row of orderedPages(input.carePages)) {
    const slug = row.slug!;
    items.push({
      label: CARE_LABELS[slug] || row.title || slug,
      href: `/client-care/${slug}`,
      current: input.section === 'care' && input.slug === slug,
      group: 'care',
    });
  }
  if (input.carePublished) {
    items.push({
      label: ui.care.questions,
      href: '/client-care/faq',
      current: input.section === 'care' && input.slug === 'faq',
      group: 'care',
    });
    items.push({
      label: ui.care.contact,
      href: '/client-care/contact',
      current: input.section === 'care' && input.slug === 'contact',
      group: 'care',
    });
  }
  for (const row of orderedPages(input.legalPages)) {
    const slug = row.slug!;
    items.push({
      label: LEGAL_LABELS[slug] || row.title || slug,
      href: `/legal/${slug}`,
      current: input.section === 'legal' && input.slug === slug,
      group: 'legal',
    });
  }
  return items;
}

export function publishedCareHrefs(nav: CareNavItem[]): Set<string> {
  return new Set(nav.map((item) => item.href));
}

export function firstPublishedCareHref(published: Set<string>): string | null {
  for (const href of [
    '/client-care/shipping',
    '/client-care/returns',
    '/client-care/faq',
    '/client-care/contact',
  ]) {
    if (published.has(href)) return href;
  }
  return null;
}

const PUBLISHED_CARE_QUERY = `{
  "care": *[_id == "clientCarePage"][0]._id,
  "pages": *[_type == "infoPage" && defined(slug.current)] | order(order asc){
    title, "slug": slug.current, order, section
  }
}`;

export async function loadPublishedCareNav(): Promise<CareNavItem[]> {
  if (!sanityConfigured()) {
    return buildCareNav({
      carePublished: true,
      carePages: CARE_ROUTES.filter((r) => r.kind === 'prose'),
      legalPages: LEGAL_ROUTES,
      section: 'care',
      slug: '',
    });
  }
  const raw = await sanityFetch<{
    care?: string | null;
    pages?: { title?: string; slug?: string; order?: number; section?: string }[] | null;
  }>(PUBLISHED_CARE_QUERY);
  const pages = raw.pages || [];
  return buildCareNav({
    carePublished: Boolean(raw.care),
    carePages: pages.filter((p) => p.section === 'care'),
    legalPages: pages.filter((p) => p.section === 'legal'),
    section: 'care',
    slug: '',
  });
}

export async function loadCare(opts: {
  section: 'care' | 'legal';
  slug: string;
  sent?: boolean;
  topic?: string | null;
  reference?: string | null;
}): Promise<CarePageData | null> {
  const parsed = parseCareSlug(opts.section, opts.slug);
  if (!parsed) return null;
  if (!sanityConfigured()) return null;

  let raw: RawCare;
  try {
    raw = await sanityFetch<RawCare>(careQuery, { slug: opts.slug });
  } catch {
    return null;
  }

  const care = raw.care;
  const page = raw.page;
  const flags = await getDisplayFlags();

  const nav = buildCareNav({
    carePublished: Boolean(care),
    carePages: raw.nav?.care,
    legalPages: raw.nav?.legal,
    section: opts.section,
    slug: opts.slug,
  });

  const studioFallback =
    '[NEVMA Style studio address, London] · collections by appointment only';
  let studioBody = resolveProductText(studioFallback);
  try {
    const settings = await sanityFetch<{ studioLine?: ProductText | string } | null>(
      `*[_id == "siteSettings"][0]{studioLine}`,
    );
    const raw = settings?.studioLine;
    studioBody =
      typeof raw === 'string'
        ? raw.trim()
          ? productTextToParagraph(raw)
          : studioBody
        : (resolveProductText(raw) ?? studioBody);
  } catch {
    /* keep fallback */
  }
  const studioPlain = singlePlainParagraph(studioBody);
  const studioHtml = renderProductText(studioBody);

  const topics =
    care?.contact?.topics?.filter(Boolean) ||
    ['Order', 'Return', 'A piece', 'Press', 'Other'];
  const topicParam = (opts.topic || '').trim();
  const selectedTopic =
    topics.find((t) => t.toLowerCase() === topicParam.toLowerCase()) ||
    topics.find((t) => topicParam && t.toLowerCase().includes(topicParam.toLowerCase())) ||
    topics[0] ||
    'Order';

  if (parsed.kind === 'faq') {
    if (!care) return null;
    return {
      kind: 'faq',
      eyebrow: care?.eyebrow || ui.care.clientCare,
      title: care?.title || 'How can we help?',
      docTitle: care?.faqTitle || ui.care.questions,
      meta: care?.faqMeta || 'The ones we hear most',
      nav,
      bodyHtml: '',
      faq: (care?.faq || [])
        .filter((f) => f.q && f.a)
        .map((f) => ({ q: visibleSiteCopy(f.q!, flags), a: visibleSiteCopy(f.a!, flags) })),
      contact: null,
      seo: care?.seo || {},
    };
  }

  if (parsed.kind === 'contact') {
    if (!care) return null;
    return {
      kind: 'contact',
      eyebrow: care?.eyebrow || ui.care.clientCare,
      title: care?.title || 'How can we help?',
      docTitle: care?.contact?.title || ui.care.contact,
      meta: care?.contact?.meta || 'Client care · London',
      nav,
      bodyHtml: '',
      faq: [],
      contact: {
        intro:
          care?.contact?.intro ||
          'We reply within one working day, Monday to Friday, London time. Email [style@nevma…] or use the form.',
        topics,
        selectedTopic,
        privacyNote:
          care?.contact?.privacyNote ||
          'Protected by Cloudflare Turnstile. We use your details only to reply.',
        sentMessage:
          care?.contact?.sentMessage ||
          'Thank you. Your message reached client care; we’ll reply by tomorrow evening.',
        sent: Boolean(opts.sent),
        studioHtml,
        studioPlain,
        reference: opts.reference || undefined,
      },
      seo: care?.seo || {},
    };
  }

  if (!page?.title) return null;

  return {
    kind: 'prose',
    eyebrow: care?.eyebrow || ui.care.clientCare,
    title: care?.title || 'How can we help?',
    docTitle: page.title,
    meta: page.meta || '',
    nav,
    bodyHtml: withCookieSettings(opts.slug, proseToHtml(page.body || [], raw.cookieScan)),
    faq: [],
    contact: null,
    seo: page.seo || care?.seo || {},
  };
}
