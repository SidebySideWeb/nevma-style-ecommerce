# Deploy, environments and jobs

**Editors:** day-to-day content and commerce steps live in [EDITORS.md](./EDITORS.md).

## Accounts (client pays running costs; see the NEVMA cost document)
Vercel (NEVMA team, Pro) · Sanity project "NEVMA Style" in the NEVMA organization (Free plan) · Shopify Basic · Viva (Smart Checkout app) · Resend (domain verified, sender e.g. style@<domain>) · Cloudflare Turnstile (site key for the domain) · GitHub repo `nevma-style`.

## Environment variables (`.env.example`)
| Name | Where | Notes |
|---|---|---|
| `PUBLIC_SITE_URL` | web | canonical origin |
| `PUBLIC_SANITY_PROJECT_ID`, `PUBLIC_SANITY_DATASET` | web | dataset `production` (private) |
| `SANITY_READ_TOKEN` | web (server) | Viewer robot token |
| `SANITY_REVALIDATE_SECRET` | web (server) | Sanity webhook secret |
| `COMMERCE_ENABLED` | web | `true` (shop live); `false` only as an emergency switch |
| `COMMERCE_MOCK` | web | `1` locally/tests only; refused in production |
| `SHOPIFY_STORE_DOMAIN` | web | `<shop>.myshopify.com` |
| `SHOPIFY_API_VERSION` | web | `2026-10` |
| `SHOPIFY_STOREFRONT_PUBLIC_TOKEN` | web | only if a browser call is ever needed |
| `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` | web (server) | Headless channel private token |
| `SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID` | web (server) | Customer Account API (public client, PKCE) |
| `SHOPIFY_SHOP_ID` | web (server) | for Customer Account discovery/endpoints |
| `SHOPIFY_WEBHOOK_SECRET` | web (server) | from the webhook app / store settings |
| `SHOPIFY_ADMIN_TOKEN` | scripts only | optional: drop schedule check, seeding |
| `SESSION_SECRET` | web (server) | 32+ bytes, encrypts ns_session / ns_flash |
| `SANITY_WRITE_TOKEN` | web (server) | Editor robot token: form submissions, customer wishlist/preferences, alert log |
| `RESEND_API_KEY`, `MAIL_FROM`, `CLIENT_CARE_TO` | web (server) | |
| `COOKIE_ALERT_TO` | GitHub Actions | optional; cookie-scan alerts. Falls back to `CLIENT_CARE_TO` |
| `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | web | Live widget `0x4AAAAAAGo-DQqlX8SC8GNH`. Secret is server-only. |
| `TURNSTILE_HOSTNAMES` | web | Production: `style.nevma.co.uk,nevma-style.vercel.app`. Local: `localhost,127.0.0.1`. Preview also accepts `VERCEL_URL`. |
| `CRON_SECRET` | web (server) | Vercel cron auth |
| `PUBLIC_FIXED_NOW` | web | mock mode only |
| `SANITY_STUDIO_PROJECT_ID`, `SANITY_STUDIO_DATASET` | studio | |

## Vercel
Project root `apps/web`, framework Astro, Node 22, region `lhr1` (London). Production branch `main`; previews per PR (preview domain added to Shopify Customer Account callbacks). Public shop domain: `style.nevma.co.uk`. ISR bypass token = `SANITY_REVALIDATE_SECRET`-derived; on-demand revalidation per path from `/api/revalidate` and `/api/shopify/webhook`.

Crons (`vercel.json`): `/api/cron/drops` every 5 minutes (sends "it's open" emails once per drop, deletes the requests, revalidates) · `/api/cron/studio-revalidate` every minute (flushes queued Studio edits once the last change is at least 5 minutes old) · `/api/cron/retention` daily 03:10 UTC · `/api/cron/wishlist-alerts` hourly fallback.

## Cookie scan
Workflow **Cookie scan** (`.github/workflows/cookie-scan.yml`): Monday 06:15 UTC and `workflow_dispatch`. It installs Chromium (CI does not cache Playwright), runs `scripts/scan-cookies.mjs` against `https://nevma-style.vercel.app`, then `scripts/publish-cookie-scan.mjs`. Secrets: `SANITY_WRITE_TOKEN`, `RESEND_API_KEY`, `MAIL_FROM`, `CLIENT_CARE_TO` (or `COOKIE_ALERT_TO`). Local dry run: `pnpm --filter studio exec tsx ../../scripts/scan-cookies.mjs --dry-run` (prints JSON, no Sanity write). Hosted Studio and schema for `cookieScan` were deployed on 23 Dec from `feature/cookie-scan`. The production site still needs the branch merged before the Cookies page can render the automatic table.

## Sanity
`pnpm --filter studio deploy` → `nevma-style.sanity.studio`. Webhook: on create/update/delete of all types except none → `https://<domain>/api/revalidate`, secret header, projection as in CONTENT-MODEL.md. CORS: site origin (no credentials). Weekly encrypted dataset export → Cloudflare R2 (see [BACKUPS](./BACKUPS.md)).

## Shopify webhooks
Product and collection changes reach the site through Sanity Connect → Sanity webhook. Register only `inventory_levels/update` (stock) → `https://<domain>/api/shopify/webhook` (JSON, API 2026-10). Include `product` and `collection` in the Sanity webhook filter. Register via the Admin API script `scripts/shopify-webhooks.mjs` (prompt 13) or a custom app.

## Launch checklist (one launch in December, shop live)
Content and site: `pnpm test:fidelity` green locally (not a CI gate), `check-placeholders --strict` with agreed exceptions only, legal texts from NEVMA's lawyer, Turnstile live, Resend domain verified, analytics consent, noindex off on production only, redirects, 404, sitemap, robots.
Shop: Shopify live store with products, prices and stock checked against Sanity (`scripts/shopify-smoke.mjs` clean), Viva test order passed, checkout and order status page branded, Customer Account callbacks on the production domain, webhooks registered, drop schedule (STYLE 002 at its opensAt) set in both Shopify and Sanity, one real low-value order placed and refunded end to end.
Backups: repository secrets `SANITY_AUTH_TOKEN`, `SANITY_PROJECT_ID`, `SANITY_DATASET`, `AGE_RECIPIENT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_AWS_ACCESS_KEY_ID`, `BACKUP_AWS_SECRET_ACCESS_KEY`, `HEALTHCHECK_URL`; variable `BACKUP_PREFIX`=`style`; R2 lifecycle rules for `style/weekly/` (60 days) and `style/monthly/` (365 days); one manual **Backups** run green (see [BACKUPS](./BACKUPS.md)).
