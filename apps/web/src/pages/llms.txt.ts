import type { APIRoute } from 'astro';
import { firstPublishedCareHref, loadPublishedCareNav, publishedCareHrefs } from '../lib/care';
import { siteOrigin } from '../lib/seo';

export const GET: APIRoute = async () => {
  const origin = siteOrigin();
  let careHref = '/client-care/faq';
  try {
    careHref = firstPublishedCareHref(publishedCareHrefs(await loadPublishedCareNav())) || careHref;
  } catch {
    /* keep the questions page */
  }
  const body = [
    '# NEVMA Style',
    '',
    '> Limited-edition shop for NEVMA, a London music company. Up to five pieces of each colourway; never restocked.',
    '',
    `Site: ${origin}`,
    `Sitemap: ${origin}/sitemap.xml`,
    '',
    '## Primary pages',
    `- Home: ${origin}/`,
    `- Story: ${origin}/story`,
    `- Client care: ${origin}${careHref}`,
    '',
    '## Notes for agents',
    '- Prices and stock come from Shopify at request time; editorial copy from Sanity.',
    '- Do not index /bag, /account*, or /wishlist.',
    '- English (UK) only. Times in Europe/London.',
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
};
