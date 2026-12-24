import { describe, expect, it } from 'vitest';
import { buildCareNav, firstPublishedCareHref, publishedCareHrefs, withCookieSettings } from './care';

describe('buildCareNav', () => {
  it('lists only published policy pages, then questions and contact', () => {
    const nav = buildCareNav({
      carePublished: true,
      carePages: [],
      legalPages: [
        { slug: 'privacy', title: 'Privacy notice', order: 2 },
        { slug: 'cookies', title: 'Cookies', order: 3 },
      ],
      section: 'care',
      slug: 'contact',
    });

    expect(nav.map((item) => item.href)).toEqual([
      '/client-care/faq',
      '/client-care/contact',
      '/legal/privacy',
      '/legal/cookies',
    ]);
    expect(nav.find((item) => item.href === '/client-care/contact')?.current).toBe(true);
    expect(firstPublishedCareHref(publishedCareHrefs(nav))).toBe('/client-care/faq');
  });
});

describe('withCookieSettings', () => {
  it('adds the Cookie settings button on the Cookies page when the body has none', () => {
    const html = withCookieSettings('cookies', '<p>Policy</p>');
    expect(html).toContain('data-consent-open');
    expect(html).toContain('Cookie settings');
    expect(withCookieSettings('privacy', '<p>Policy</p>')).toBe('<p>Policy</p>');
    expect(withCookieSettings('cookies', '<button data-consent-open>Cookie settings</button>')).toBe(
      '<button data-consent-open>Cookie settings</button>',
    );
  });
});
