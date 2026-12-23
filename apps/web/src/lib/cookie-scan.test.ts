import { describe, expect, it } from 'vitest';
import {
  detectViolations,
  formatDuration,
  matchObserved,
  matchRegistry,
  publishPlan,
  renderCookieTable,
  scanContentHash,
} from './cookie-scan';
import { proseToHtml } from './sanity/prose';

describe('cookie registry', () => {
  it('matches exact names, regex patterns, and leaves unknowns unmatched', () => {
    expect(matchRegistry('ns_cart')?.purpose).toMatch(/bag/i);
    expect(matchRegistry('_ga_ABC123')?.provider).toBe('Google Analytics');
    expect(matchRegistry('cf_chl_opt')?.provider).toBe('Cloudflare');
    expect(matchRegistry('_shopify_essential')?.category).toBe('necessary');
    expect(matchRegistry('_shopify_marketing')?.category).toBe('marketing');
    expect(matchRegistry('totally_unknown')).toBeNull();
  });
});

describe('duration formatting', () => {
  const now = 1_700_000_000;
  it('formats session, days, months and years', () => {
    expect(formatDuration(-1, now)).toBe('Session');
    expect(formatDuration(now + 30 * 86400, now)).toBe('30 days');
    expect(formatDuration(now + 183 * 86400, now)).toBe('6 months');
    expect(formatDuration(now + 730 * 86400, now)).toBe('2 years');
  });
});

describe('violations', () => {
  it('flags analytics or marketing cookies seen before consent', () => {
    const cookies = matchObserved(
      [
        { name: 'ns_consent', domain: 'nevma-style.vercel.app', expires: -1, pass: 'before' },
        { name: '_ga', domain: '.nevma-style.vercel.app', expires: -1, pass: 'before' },
        { name: '_shopify_analytics', domain: '.myshopify.com', expires: -1, pass: 'after' },
      ],
      'nevma-style.vercel.app',
      { production: true },
    ).cookies;
    expect(detectViolations(cookies).map((c) => c.name)).toEqual(['_ga']);
  });

  it('drops preview-only cookies on a production scan', () => {
    const { cookies } = matchObserved(
      [{ name: '_vercel_jwt', domain: 'nevma-style.vercel.app', expires: -1, pass: 'before' }],
      'nevma-style.vercel.app',
      { production: true },
    );
    expect(cookies).toEqual([]);
  });
});

describe('cookie table render', () => {
  const scan = {
    scannedAt: '2026-12-23T12:00:00.000Z',
    cookies: [
      {
        name: 'ns_cart',
        provider: 'NEVMA Style',
        purpose: 'Keeps your bag.',
        category: 'necessary' as const,
        duration: '14 days',
        firstParty: true,
        seenBeforeConsent: true,
      },
      {
        name: '_ga',
        provider: 'Google Analytics',
        purpose: 'Distinguishes visitors.',
        category: 'analytics' as const,
        duration: '2 years',
        firstParty: false,
        seenBeforeConsent: false,
      },
    ],
    unknown: [{ name: 'mystery', domain: 'example.com' }],
    overrides: [{ name: 'ns_cart', purpose: 'Holds the bag id.', duration: 'Two weeks' }],
  };

  it('renders both categories, overrides, last checked and the unknown line', () => {
    const html = renderCookieTable(scan);
    expect(html).toContain('<h3>Strictly necessary</h3>');
    expect(html).toContain('<h3>Analytics</h3>');
    expect(html).toContain('Holds the bag id.');
    expect(html).toContain('Two weeks');
    expect(html).toContain('Last checked: 23 December 2026');
    expect(html).toContain('We are reviewing 1 new cookie');
    expect(html).not.toContain('mystery');
    expect(html).toContain('data-consent-open');
    expect(html.indexOf('ns_cart')).toBeLessThan(html.indexOf('_ga'));
  });

  it('filters categories and falls back to the registry', () => {
    const onlyNecessary = renderCookieTable(scan, ['necessary']);
    expect(onlyNecessary).toContain('Strictly necessary');
    expect(onlyNecessary).not.toContain('<h3>Analytics</h3>');
    const fallback = renderCookieTable(null);
    expect(fallback).toContain('ns_consent');
    expect(fallback).not.toContain('Last checked:');
    expect(fallback).not.toContain('_vercel_jwt');
  });

  it('renders through Portable Text', () => {
    const html = proseToHtml([{ _type: 'cookieTable' }], scan);
    expect(html).toContain('class="s-tbl"');
    expect(html).toContain('Holds the bag id.');
  });
});

describe('publish hash', () => {
  const payload = {
    cookies: [
      {
        name: 'ns_cart',
        provider: 'NEVMA Style',
        purpose: 'Keeps your bag.',
        category: 'necessary' as const,
        duration: '14 days',
        firstParty: true,
        seenBeforeConsent: true,
      },
    ],
    unknown: [],
    violations: [],
  };

  it('is stable and skips a write when nothing changed', () => {
    expect(scanContentHash(payload)).toBe(scanContentHash({ ...payload, cookies: [...payload.cookies] }));
    expect(publishPlan(payload, payload).write).toBe(false);
    const next = {
      ...payload,
      cookies: [
        ...payload.cookies,
        {
          name: 'ns_consent',
          provider: 'NEVMA Style',
          purpose: 'Remembers your cookie choice.',
          category: 'necessary' as const,
          duration: '6 months',
          firstParty: true,
          seenBeforeConsent: true,
        },
      ],
    };
    const plan = publishPlan(payload, next);
    expect(plan.write).toBe(true);
    expect(plan.added).toEqual(['ns_consent']);
  });
});
