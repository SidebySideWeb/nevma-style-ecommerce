import { cookieRegistry, type CookieCategory, type CookieRegistryEntry } from '../content/cookie-registry';
import { ui } from '../content/ui';

export type ScanPass = 'before' | 'after';

export type ObservedCookie = {
  name: string;
  domain: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: string;
  pass: ScanPass;
};

export type ObservedStorage = {
  key: string;
  origin: string;
  kind: 'localStorage' | 'sessionStorage';
  pass: ScanPass;
};

export type MatchedCookie = {
  name: string;
  provider: string;
  purpose: string;
  category: CookieCategory;
  duration: string;
  firstParty: boolean;
  seenBeforeConsent: boolean;
  previewOnly?: boolean;
};

export type CookieOverride = {
  name?: string;
  purpose?: string;
  duration?: string;
};

export type CookieScanDoc = {
  scannedAt?: string;
  siteUrl?: string;
  cookies?: MatchedCookie[];
  unknown?: { name?: string; domain?: string; duration?: string; pass?: string }[];
  overrides?: CookieOverride[];
};

export function matchRegistry(name: string, registry = cookieRegistry): CookieRegistryEntry | null {
  for (const entry of registry) {
    if (typeof entry.match === 'string' && entry.match === name) return entry;
  }
  for (const entry of registry) {
    if (entry.match instanceof RegExp && entry.match.test(name)) return entry;
  }
  return null;
}

export function formatDuration(expires: number | undefined, nowSec = Math.floor(Date.now() / 1000)): string {
  if (expires == null || expires < 0) return 'Session';
  const seconds = Math.max(0, Math.round(expires - nowSec));
  if (seconds < 60) return 'Session';
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  const hours = Math.round(seconds / 3600);
  if (hours < 36) return hours === 1 ? '1 hour' : `${hours} hours`;
  const days = Math.round(seconds / 86400);
  if (days < 45) return days === 1 ? '1 day' : `${days} days`;
  const months = Math.round(days / 30.44);
  if (months < 18) return months === 1 ? '1 month' : `${months} months`;
  const years = Math.round(days / 365);
  return years === 1 ? '1 year' : `${years} years`;
}

export function isFirstParty(domain: string, siteHost: string): boolean {
  const host = domain.replace(/^\./, '').toLowerCase();
  const site = siteHost.replace(/^\./, '').toLowerCase();
  return host === site || host.endsWith(`.${site}`) || site.endsWith(`.${host}`);
}

export function detectViolations(cookies: MatchedCookie[]): MatchedCookie[] {
  return cookies.filter(
    (cookie) =>
      cookie.seenBeforeConsent && (cookie.category === 'analytics' || cookie.category === 'marketing'),
  );
}

export function matchObserved(
  observed: ObservedCookie[],
  siteHost: string,
  opts: { production?: boolean } = {},
): { cookies: MatchedCookie[]; unknown: { name: string; domain: string; duration: string; pass: ScanPass }[] } {
  const byName = new Map<string, MatchedCookie>();
  const unknown: { name: string; domain: string; duration: string; pass: ScanPass }[] = [];
  const unknownSeen = new Set<string>();

  for (const item of observed) {
    const entry = matchRegistry(item.name);
    const duration = formatDuration(item.expires);
    if (!entry) {
      const key = `${item.name}|${item.domain}`;
      if (!unknownSeen.has(key)) {
        unknownSeen.add(key);
        unknown.push({ name: item.name, domain: item.domain, duration, pass: item.pass });
      }
      continue;
    }
    if (opts.production && entry.previewOnly) continue;
    const prev = byName.get(item.name);
    const seenBeforeConsent = item.pass === 'before' || Boolean(prev?.seenBeforeConsent);
    byName.set(item.name, {
      name: item.name,
      provider: entry.provider,
      purpose: entry.purpose,
      category: entry.category,
      duration: entry.duration || duration,
      firstParty: entry.firstParty ?? isFirstParty(item.domain, siteHost),
      seenBeforeConsent,
      previewOnly: entry.previewOnly,
    });
  }

  return { cookies: [...byName.values()], unknown };
}

export function registryFallback(production = true): MatchedCookie[] {
  const rows: MatchedCookie[] = [];
  for (const entry of cookieRegistry) {
    if (typeof entry.match !== 'string') continue;
    if (production && entry.previewOnly) continue;
    rows.push({
      name: entry.match,
      provider: entry.provider,
      purpose: entry.purpose,
      category: entry.category,
      duration: entry.duration || 'Session',
      firstParty: Boolean(entry.firstParty),
      seenBeforeConsent: entry.category === 'necessary',
    });
  }
  return rows;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyOverride(row: MatchedCookie, overrides: CookieOverride[] | undefined): MatchedCookie {
  const entry = matchRegistry(row.name);
  const hit = overrides?.find((item) => item.name === row.name);
  return {
    ...row,
    provider: entry?.provider || row.provider,
    category: entry?.category || row.category,
    purpose: hit?.purpose?.trim() || entry?.purpose || row.purpose,
    duration: hit?.duration?.trim() || entry?.duration || row.duration,
    firstParty: entry?.firstParty ?? row.firstParty,
  };
}

function sortRows(rows: MatchedCookie[]): MatchedCookie[] {
  return [...rows].sort((a, b) => {
    if (a.firstParty !== b.firstParty) return a.firstParty ? -1 : 1;
    const provider = a.provider.localeCompare(b.provider, 'en');
    if (provider) return provider;
    return a.name.localeCompare(b.name, 'en');
  });
}

export function formatCheckedDate(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const TABLE_WRAP = 'overflow-x: auto; margin: 24px 0';

export function renderCookieTable(
  scan: CookieScanDoc | null | undefined,
  categories?: CookieCategory[] | null,
): string {
  const wanted = categories?.length ? categories : (['necessary', 'analytics', 'marketing'] as CookieCategory[]);
  const source = scan?.cookies?.length ? scan.cookies : registryFallback(true);
  const rows = sortRows(
    source
      .filter((row) => !row.previewOnly && wanted.includes(row.category))
      .map((row) => applyOverride(row, scan?.overrides)),
  );

  const tables = wanted
    .map((category) => {
      const group = rows.filter((row) => row.category === category);
      if (!group.length) return '';
      const body = group
        .map(
          (row) =>
            `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.provider)}</td><td>${escapeHtml(row.purpose)}</td><td>${escapeHtml(row.duration)}</td></tr>`,
        )
        .join('\n');
      return `<h3>${ui.cookieTable.category[category]}</h3>\n<div style="${TABLE_WRAP}"><table class="s-tbl"><thead><tr><th scope="col">${ui.cookieTable.name}</th><th scope="col">${ui.cookieTable.provider}</th><th scope="col">${ui.cookieTable.purpose}</th><th scope="col">${ui.cookieTable.duration}</th></tr></thead><tbody>\n${body}\n</tbody></table></div>`;
    })
    .filter(Boolean)
    .join('\n');

  const checked = formatCheckedDate(scan?.scannedAt);
  const last = checked ? `<p>${ui.cookieTable.lastChecked(checked)}</p>` : '';
  const unknownCount = scan?.unknown?.length || 0;
  const reviewing = unknownCount > 0 ? `<p>${ui.cookieTable.reviewing(unknownCount)}</p>` : '';
  return [tables, last, reviewing, cookieSettingsButton()].filter(Boolean).join('\n');
}

export function cookieSettingsButton(): string {
  return `<button type="button" class="s-btn s-btn-o s-btn-sm" data-consent-open>${ui.care.cookieSettings}</button>`;
}

export function scanContentHash(input: {
  cookies: MatchedCookie[];
  unknown: { name: string; domain: string }[];
  violations: { name: string }[];
}): string {
  const payload = JSON.stringify({
    cookies: input.cookies
      .map((c) => [c.name, c.provider, c.purpose, c.category, c.duration, c.firstParty])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    unknown: input.unknown.map((u) => [u.name, u.domain]).sort((a, b) => a[0].localeCompare(b[0])),
    violations: input.violations.map((v) => v.name).sort(),
  });
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function publishPlan(
  prev: { cookies: MatchedCookie[]; unknown: { name: string; domain: string }[]; violations: { name: string }[] } | null,
  next: { cookies: MatchedCookie[]; unknown: { name: string; domain: string }[]; violations: { name: string }[] },
): {
  write: boolean;
  hash: string;
  added: string[];
  removed: string[];
  review: boolean;
  status: 'ok' | 'needs review';
} {
  const hash = scanContentHash(next);
  const review = next.unknown.length > 0 || next.violations.length > 0;
  const status = review ? 'needs review' : 'ok';
  if (prev && scanContentHash(prev) === hash) {
    return { write: false, hash, added: [], removed: [], review, status };
  }
  const prevNames = new Set((prev?.cookies || []).map((c) => c.name));
  const nextNames = new Set(next.cookies.map((c) => c.name));
  return {
    write: true,
    hash,
    added: [...nextNames].filter((name) => !prevNames.has(name)).sort(),
    removed: [...prevNames].filter((name) => !nextNames.has(name)).sort(),
    review,
    status,
  };
}
