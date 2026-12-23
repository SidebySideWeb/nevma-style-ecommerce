/**
 * Write cookieScan when the scan hash changed. Email unknown / violations / cookie add-remove.
 * Usage: pnpm --filter studio exec tsx ../../scripts/publish-cookie-scan.mjs [cookie-scan.json]
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishPlan } from '../apps/web/src/lib/cookie-scan.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, 'apps/web/package.json'));
const { createClient } = require('@sanity/client');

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

const file = resolve(root, process.argv[2] || 'cookie-scan.json');
const scan = JSON.parse(readFileSync(file, 'utf8'));
const productionHost = (() => {
  try {
    const host = new URL(scan.siteUrl).hostname;
    return host === 'nevma-style.vercel.app' || host === 'style.nevma.co.uk';
  } catch {
    return true;
  }
})();

const cookies = (scan.cookies || [])
  .filter((c) => !(productionHost && c.previewOnly))
  .map((c) => ({
    _key: c.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'cookie',
    name: c.name,
    provider: c.provider,
    purpose: c.purpose,
    category: c.category,
    duration: c.duration,
    firstParty: Boolean(c.firstParty),
  }));

const unknown = (scan.unknown || []).map((u, i) => ({
  _key: `u${i}`,
  name: u.name,
  domain: u.domain,
  duration: u.duration,
  pass: u.pass,
}));

const violations = (scan.violations || []).map((v, i) => ({
  _key: `v${i}`,
  name: v.name,
  category: v.category,
  provider: v.provider,
}));

const projectId = process.env.PUBLIC_SANITY_PROJECT_ID || process.env.SANITY_STUDIO_PROJECT_ID;
const dataset = process.env.PUBLIC_SANITY_DATASET || process.env.SANITY_STUDIO_DATASET || 'production';
const token = process.env.SANITY_WRITE_TOKEN;
if (!projectId || !token) {
  console.error('Need PUBLIC_SANITY_PROJECT_ID and SANITY_WRITE_TOKEN');
  process.exit(1);
}

const client = createClient({
  projectId,
  dataset,
  token,
  apiVersion: '2026-10-01',
  useCdn: false,
});

const prev = await client.getDocument('cookieScan');
const plan = publishPlan(
  prev
    ? {
        cookies: prev.cookies || [],
        unknown: prev.unknown || [],
        violations: prev.violations || [],
      }
    : null,
  { cookies, unknown, violations },
);

if (!plan.write) {
  console.log('cookieScan unchanged');
  process.exit(0);
}

const next = {
  _id: 'cookieScan',
  _type: 'cookieScan',
  scannedAt: scan.scannedAt,
  siteUrl: scan.siteUrl,
  cookies,
  unknown,
  violations,
  status: plan.status,
  contentHash: plan.hash,
  overrides: prev?.overrides || [],
  previous: prev
    ? {
        scannedAt: prev.scannedAt,
        siteUrl: prev.siteUrl,
        cookies: prev.cookies || [],
        unknown: prev.unknown || [],
        violations: prev.violations || [],
        status: prev.status,
      }
    : undefined,
};

await client.createOrReplace(next);
console.log(`cookieScan written (${plan.status})`);

const to = process.env.COOKIE_ALERT_TO || process.env.CLIENT_CARE_TO;
const from = process.env.MAIL_FROM;
const apiKey = process.env.RESEND_API_KEY;
if (!to || !from || !apiKey) {
  console.log('Email skipped (mail env missing)');
  process.exit(0);
}

const studio = 'https://nevma-style.sanity.studio/structure/cookieScan';
let subject = '';
let text = '';
if (plan.review) {
  subject = 'Cookie scan needs review';
  const lines = [
    `Scan of ${scan.siteUrl} at ${scan.scannedAt}`,
    '',
    unknown.length ? `Unknown:\n${unknown.map((u) => `- ${u.name} (${u.domain}, ${u.pass})`).join('\n')}` : '',
    violations.length
      ? `Violations (set before consent):\n${violations.map((v) => `- ${v.name} (${v.category})`).join('\n')}`
      : '',
    '',
    studio,
  ];
  text = lines.filter(Boolean).join('\n');
} else if (plan.added.length || plan.removed.length) {
  subject = `Cookie table updated: +${plan.added.length} / −${plan.removed.length}`;
  text = [
    plan.added.length ? `Added: ${plan.added.join(', ')}` : '',
    plan.removed.length ? `Removed: ${plan.removed.join(', ')}` : '',
    studio,
  ]
    .filter(Boolean)
    .join('\n');
}

if (!subject) process.exit(0);

const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
  body: JSON.stringify({ from, to, subject, text }),
});
if (!res.ok) {
  console.error('Email failed');
  process.exit(1);
}
console.log('Alert email sent');
