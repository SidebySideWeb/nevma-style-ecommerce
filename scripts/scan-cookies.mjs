/**
 * Visit the live shop like a customer, record cookies and storage, match the registry.
 * Usage: pnpm --filter studio exec tsx ../../scripts/scan-cookies.mjs [--dry-run]
 * --dry-run prints JSON and does not write cookie-scan.json.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectViolations,
  formatDuration,
  matchObserved,
  matchRegistry,
} from '../apps/web/src/lib/cookie-scan.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, 'apps/web/package.json'));
const { chromium } = require('@playwright/test');
const dryRun = process.argv.includes('--dry-run');

function loadEnv() {
  const file = resolve(root, '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

loadEnv();

const PRODUCTION = 'https://nevma-style.vercel.app';
const siteUrl = (process.env.SCAN_SITE_URL || process.env.PUBLIC_SITE_URL || PRODUCTION).replace(/\/$/, '');
const scanOrigin = siteUrl.includes('localhost') || siteUrl.includes('127.0.0.1') ? PRODUCTION : siteUrl;
const host = new URL(scanOrigin).hostname;
const production = host === 'nevma-style.vercel.app' || host === 'style.nevma.co.uk';

async function discover(page) {
  if (process.env.SCAN_URLS) {
    return process.env.SCAN_URLS.split(',').map((u) => u.trim()).filter(Boolean);
  }
  await page.goto(`${scanOrigin}/`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href') || ''));
  const drop =
    process.env.SCAN_DROP ||
    hrefs.find((h) => h.startsWith('/drops/') && h !== '/drops') ||
    '/drops/style-001';
  const product =
    process.env.SCAN_PRODUCT ||
    hrefs.find((h) => /^\/pieces\/[^/?#]+$/.test(h)) ||
    '/pieces/suede-cap-sand';
  return [
    `${scanOrigin}/`,
    `${scanOrigin}${drop.startsWith('http') ? new URL(drop).pathname : drop}`,
    `${scanOrigin}/pieces`,
    `${scanOrigin}${product.startsWith('http') ? new URL(product).pathname : product}`,
    `${scanOrigin}/bag`,
    `${scanOrigin}/account/sign-in`,
    `${scanOrigin}/legal/cookies`,
  ];
}

async function setConsent(page, accept) {
  const panel = page.locator('[data-consent-panel]');
  await panel.waitFor({ state: 'attached', timeout: 10000 });
  const opener = page.locator('[data-consent-open], button:has-text("Cookie settings")').first();
  if (await opener.count()) {
    await opener.click({ timeout: 5000 }).catch(() => {});
  }
  if (!(await panel.isVisible())) {
    // Playwright sets navigator.webdriver, so the first-visit banner stays closed
    // and production Cookies currently has no Cookie settings button.
    await page.evaluate(() => {
      const scrim = document.querySelector('[data-consent-scrim]');
      const el = document.querySelector('[data-consent-panel]');
      if (scrim) scrim.hidden = false;
      if (el) {
        el.hidden = false;
        el.style.display = 'flex';
      }
    });
  }
  await panel.waitFor({ state: 'visible', timeout: 10000 });
  await page.locator(accept ? '[data-consent-accept]' : '[data-consent-reject]').click();
  await panel.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
}

async function visit(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 45000 });
  await page.waitForSelector('iframe[src*="challenges.cloudflare"], .cf-turnstile', { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

async function readStorage(page, pass, bag) {
  const origin = new URL(page.url()).origin;
  const data = await page.evaluate(() => ({
    local: Object.keys(window.localStorage),
    session: Object.keys(window.sessionStorage),
  }));
  for (const key of data.local) bag.push({ key, origin, kind: 'localStorage', pass });
  for (const key of data.session) bag.push({ key, origin, kind: 'sessionStorage', pass });
}

function cookieRows(list, pass, seen) {
  for (const c of list) {
    const id = `${c.name}|${c.domain}|${c.path || '/'}`;
    const prev = seen.get(id);
    if (prev) {
      if (pass === 'before') prev.pass = 'before';
      continue;
    }
    seen.set(id, {
      name: c.name,
      domain: c.domain,
      path: c.path,
      expires: c.expires,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite,
      pass,
    });
  }
}

async function addAvailable(page, productUrl) {
  await visit(page, productUrl);
  const size = page.locator('[data-size-chips] button:not([disabled])').first();
  if (await size.count()) await size.click({ timeout: 5000 }).catch(() => {});
  const add = page.locator('[data-add]:not([disabled])').first();
  if (!(await add.count())) return false;
  await add.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return true;
}

async function openCheckout(page, context) {
  const checkout = page.locator('[data-bag-checkout]').first();
  let url = `${scanOrigin}/api/checkout`;
  await visit(page, `${scanOrigin}/bag`);
  if (await checkout.count()) {
    const href = await checkout.getAttribute('href');
    if (href && href !== '#' && href !== '/bag') url = href.startsWith('http') ? href : `${scanOrigin}${href}`;
  }
  const popup = context.waitForEvent('page', { timeout: 4000 }).catch(() => null);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
  const extra = await popup;
  const target = extra || page;
  await target.waitForTimeout(5000);
  if (extra) await extra.close().catch(() => {});
  else await page.goto(`${scanOrigin}/bag`, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
}

const browser = await chromium.launch();
const setup = await browser.newPage();
const urls = await discover(setup);
await setup.close();

const seen = new Map();
const storage = [];

async function runPass(pass, accept) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await visit(page, urls.find((u) => u.includes('/legal/cookies')) || urls[0]);
  await setConsent(page, accept);
  if (accept) {
    await visit(page, `${scanOrigin}/`);
    await page.waitForTimeout(2500);
  }
  for (const url of urls) {
    await visit(page, url);
    cookieRows(await context.cookies(), pass, seen);
    await readStorage(page, pass, storage);
  }
  if (accept) {
    const productUrl = urls.find((u) => /\/pieces\/[^/]+$/.test(u)) || urls[3];
    let added = await addAvailable(page, productUrl);
    if (!added) {
      await visit(page, `${scanOrigin}/`);
      const handles = await page.$$eval('a[href^="/pieces/"]', (as) =>
        [...new Set(as.map((a) => a.getAttribute('href') || '').filter((h) => /^\/pieces\/[^/?#]+$/.test(h)))],
      );
      for (const href of handles) {
        added = await addAvailable(page, `${scanOrigin}${href}`);
        if (added) break;
      }
    }
    cookieRows(await context.cookies(), pass, seen);
    await openCheckout(page, context);
    cookieRows(await context.cookies(), pass, seen);
    for (const p of context.pages()) {
      if (!p.isClosed()) await readStorage(p, pass, storage).catch(() => {});
    }
  }
  cookieRows(await context.cookies(), pass, seen);
  await context.close();
}

await runPass('before', false);
await runPass('after', true);
await browser.close();

const observed = [...seen.values()];
const matched = matchObserved(observed, host, { production });

const storageSeen = new Set();
for (const item of storage) {
  const id = `${item.kind}|${item.key}|${item.origin}`;
  if (storageSeen.has(id)) continue;
  storageSeen.add(id);
  const entry = matchRegistry(item.key);
  if (!entry) {
    if (!matched.unknown.some((u) => u.name === item.key && u.domain === new URL(item.origin).hostname)) {
      matched.unknown.push({
        name: item.key,
        domain: new URL(item.origin).hostname,
        duration: 'Session',
        pass: item.pass,
      });
    }
    continue;
  }
  if (production && entry.previewOnly) continue;
  if (matched.cookies.some((c) => c.name === item.key)) continue;
  matched.cookies.push({
    name: item.key,
    provider: entry.provider,
    purpose: entry.purpose,
    category: entry.category,
    duration: entry.duration || 'Session',
    firstParty: true,
    seenBeforeConsent: item.pass === 'before',
  });
}

const cookies = matched.cookies.map((c) => {
  const raw = observed.find((o) => o.name === c.name);
  return {
    ...c,
    observedDuration: raw ? formatDuration(raw.expires) : c.duration,
    domain: raw?.domain,
    path: raw?.path,
    httpOnly: raw?.httpOnly,
    secure: raw?.secure,
    sameSite: raw?.sameSite,
  };
});

const result = {
  scannedAt: new Date().toISOString(),
  siteUrl: scanOrigin,
  cookies,
  storage: [...storageSeen].map((id) => {
    const [kind, key, origin] = id.split('|');
    const first = storage.find((s) => s.kind === kind && s.key === key && s.origin === origin);
    return { key, origin, kind, pass: first?.pass || 'after' };
  }),
  unknown: matched.unknown,
  violations: detectViolations(matched.cookies).map((c) => ({
    name: c.name,
    category: c.category,
    provider: c.provider,
  })),
};

const json = `${JSON.stringify(result, null, 2)}\n`;
if (dryRun) process.stdout.write(json);
else {
  writeFileSync(resolve(root, 'cookie-scan.json'), json);
  process.stdout.write(json);
}
