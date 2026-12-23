# 24 · Cookie table that updates itself (weekly scan → Sanity → Cookies page)

Read first: `AGENTS.md`, `apps/web/src/lib/consent.ts`, `apps/web/src/components/chrome/CookieConsent.astro`,
`apps/web/src/lib/sanity/prose.ts` (+ types, tests), the Cookies policy page and its Sanity content,
`apps/studio/schemaTypes/{objects,requests,singletons}.ts`, `.github/workflows/{ci,backup}.yml`, `docs/DEPLOY.md`.

## Goal

The cookie table on the Cookies page must always match what the live site really sets, without anyone
editing it by hand. A scheduled scanner visits the live site like a visitor, records every cookie and storage
key, matches them to a reviewed list of descriptions, saves the result in Sanity, and the Cookies page renders
the table from that. New, unknown cookies are flagged by email so someone writes their description.

## 1 · Cookie registry (the descriptions, reviewed by humans)

`apps/web/src/content/cookie-registry.ts` — typed list, one entry per cookie or pattern:
`{ match: string | RegExp, provider, purpose, category: 'necessary' | 'analytics' | 'marketing', duration?, domain? }`.
Seed it with what the code and providers actually set (check the code for each first-party one):

- First party (necessary): `ns_consent` (cookie choice, ~6 months — from `CONSENT_MAX_AGE`), `ns_cart` (keeps
  your bag), `ns_session`, `ns_auth` (sign-in), `ns_create` (account creation step), `ns_flash` (one-time
  messages after a form), `ns_remind_off` (remembers you closed a reminder), `ns_wishlist` (wishlist for
  signed-out visitors). Take purpose and max-age from where each is set; say "Session" when no max-age.
- Google Analytics (analytics): `_ga`, `/^_ga_[A-Z0-9]+$/`.
- Cloudflare Turnstile (necessary): `cf_clearance`, `__cf_bm`, `/^cf_chl_/` if they appear.
- Shopify checkout / accounts (necessary or analytics per Shopify's own cookie list): `cart`, `secure_customer_sig`,
  `_tracking_consent`, `_shopify_y`, `_shopify_s`, `_shopify_essential`, `/^_shopify_/`, `keep_alive`,
  `checkout_session_token*`, `localization`, `_cmp_a` — category as Shopify documents them.
- Vercel (necessary): `_vercel_jwt` only on preview, mark `previewOnly: true` so it never shows on production.
Unknown names must never be guessed.

## 2 · Scanner (GitHub Actions, weekly + on demand)

`scripts/scan-cookies.mjs` using Playwright Chromium (already a dev dependency):
- Targets from env `SCAN_URLS` (default: production home, a drop page, /pieces, one product page, the bag,
  /account sign-in page, the Cookies page) on `PUBLIC_SITE_URL`.
- Two passes, fresh browser context each:
  1. **Before consent / reject:** load pages, choose "Reject" / essential only in our banner.
  2. **After consent:** choose "Accept all", reload the pages, add one item to the bag (fixture-safe: pick the
     first available variant; do not check out), open the checkout URL once and wait 5 s so Shopify's checkout
     cookies are set, then go back.
- Collect: `context.cookies()` for all domains visited (site and checkout domain), plus
  `localStorage` / `sessionStorage` keys per origin. Record name, domain, path, expiry (→ human duration:
  "Session", "30 days", "6 months", "2 years"), httpOnly, secure, sameSite, and in which pass it first appeared.
- Match each against the registry → `{ ...registryEntry, observedDuration, firstParty, seenBeforeConsent }`.
- **Compliance check:** any `analytics` or `marketing` cookie seen in pass 1 (before consent) is a violation.
- Output JSON: `{ scannedAt, siteUrl, cookies: [...], storage: [...], unknown: [...], violations: [...] }`.

Workflow `.github/workflows/cookie-scan.yml`: `schedule: weekly (Mon 06:15 UTC)` + `workflow_dispatch`;
install deps, `npx playwright install chromium` is NOT needed if CI already caches it — follow `ci.yml`;
run the scanner; then `node scripts/publish-cookie-scan.mjs` (below). Secrets: `SANITY_WRITE_TOKEN`,
`RESEND_API_KEY`, `MAIL_FROM`, `CLIENT_CARE_TO` (or a new `COOKIE_ALERT_TO`).

## 3 · Store in Sanity

New singleton **`cookieScan`** (id `cookieScan`, read-only in Studio, under Settings → "Cookie scan"):
`scannedAt`, `siteUrl`, `cookies[]` (name, provider, purpose, category, duration, firstParty), `unknown[]`
(name, domain, duration, pass), `violations[]`, `status` ('ok' | 'needs review').
`publish-cookie-scan.mjs` writes it only if the content changed (compare a hash), keeps the previous one in
`previous` for diffing, and:
- if `unknown` or `violations` is non-empty → email `COOKIE_ALERT_TO` with the list and the Studio link;
- if only known cookies changed (added/removed) → short email "Cookie table updated: +x / −y".
- Never write `previewOnly` entries when scanning production.

Also allow an editor to override a description without code: optional `overrides[]` in the singleton
(name → purpose/duration text). Rendering uses override → registry → scan.

## 4 · Render on the Cookies page

- New Portable Text block type **`cookieTable`** for the `prose` field (Studio label "Cookie table (automatic)",
  no fields except optional `categories` filter). Editors place it where the table should go in the Cookies
  policy text.
- `prose.ts`: render it from the `cookieScan` singleton (fetched with the page): one table per category
  (Strictly necessary · Analytics), columns Name · Provider · Purpose · Duration, sorted first-party first then
  provider. Same table styles as `simpleTable`. Under it: "Last checked: {date}" (format dd Month yyyy).
  Unknown cookies are **not** shown publicly until described; show a small line "We are reviewing {n} new
  cookie(s)" only if any exist.
- Fallback when no scan exists yet: render the registry entries (without observed duration) so the page is
  never empty.
- Revalidate the Cookies page when `cookieScan` changes (extend `/api/revalidate` type map).

## 5 · Tests and docs

- Unit: registry matching (exact, regex, unknown), duration formatting, violation detection, rendering of the
  block (both categories, overrides, fallback, unknown line), publish hash/no-op.
- Run the scanner once locally against production with `--dry-run` (prints JSON, no Sanity write) and paste the
  table in the summary. Then run the workflow once via `workflow_dispatch`.
- `pnpm -r typecheck`, `pnpm -r test`, Studio build; deploy schema **and** hosted Studio after merge only.
- Docs: `docs/EDITORS.md` (where the cookie table comes from, how to describe an unknown cookie, overrides),
  `docs/DEPLOY.md` (secrets, schedule), `docs/DECISIONS.md`.
- Work on a branch `feature/cookie-scan`, push for a preview, don't merge without my OK.
