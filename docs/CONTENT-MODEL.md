# Content model (Sanity)

**Editors:** see [EDITORS.md](./EDITORS.md) for the day-to-day Shopify + Sanity order of work (categories, drops, products).

Studio: `apps/studio` (Sanity 6.23.0). Validated: `sanity schema validate` 0 errors / 0 warnings, `tsc` clean, `sanity build` passes. Seed: `seed/nevma-style-seed.tar.gz` (22 documents, 10 photos; the design copy word for word) — check with `pnpm --filter studio check-seed`, import into the `fidelity` dataset with `pnpm --filter studio seed`. Never import the seed into production.

**Rule:** Sanity holds words, photos, film and links. Prices, sizes and stock always come from Shopify (docs/COMMERCE.md). Fixed interface wording (button labels, aria text, stock sentences, form labels) lives in `apps/web/src/content/ui.ts`, taken from `design/build/text.json`.

## Singletons (fixed IDs)
| ID | Feeds | Main fields |
|---|---|---|
| `siteSettings` | every page | announcement (drop ref, link label) · mainNav · menuExtra · footer (tagline, newsletter, links, definition, closing line, legal links, payment note, copyright with {year}) · services strip · pieceDefaults (edition `productText`, delivery, payment texts, buy note, delivery line, keep-exploring cards, default film) · notify texts · client-care email · company details (`productText`, Contact page) · Music/Moments/Instagram URLs · SEO |
| `homePage` | `/` | hero (drop, title lines, intro, stat suffix, CTA labels, hero piece, photo) · pieces (title, link label) · next (drop, background, 3 teaser slots) · rules (title + muted part, 4 items) · story teaser · world (title, 2 cards) · SEO |
| `storyPage` | `/story` | hero · belief · 2 chapters (italic word allowed) · process steps · materials (text, 3 items, photo) · pillars (3, one marked "this site") · closing |
| `clientCarePage` | `/client-care/*`, `/legal/*` | eyebrow, title · FAQ (title, meta, Q&A) · contact (title, meta, intro, topics, privacy note, sent message, inbox) |
| `shopPages` | `/pieces`, `/bag`, `/account*`, `/wishlist`, 404 | all pieces title/intro · bag notes, sold-while-in-bag text ({piece}), empty state ({drop} {left} {nextDrop} {nextDate}), drawer note ({leftWords}) · account notes, benefits, photo, delete note · wishlist texts · 404 |

## Collections
| Type | ID pattern | Fields |
|---|---|---|
| `drop` | `drop-style-001` | code, name, slug, opensAt, collection (weak ref to the synced collection), shopifyCollectionHandle (until synced), summary (Home teaser), intro (italic allowed), pieces (ordered **weak** refs so pieces can be deleted), definition band (word, pos, meaning, image), notes intro + notes (accordion), SEO |
| `piece` | `piece-<handle>` | title, **product (weak ref to the synced Shopify product; warning if its handle differs)**, **handle (= Shopify handle, = URL)**, number (N°), drop, **opensAt (optional; only if later than the drop)**, category, colour, **group (optional weak ref to `pieceGroup`)**, **destination (optional; chip label on the product page)**, swatch, otherColours (weak), reference, cardStory, lead, body, facts, **sizeFitText** (`productText`: paragraph, h4, bullets, numbers, bold, italic, link), sizeGuide (unit, sizes, rows — sizes still used by preorder/upcoming), **careText** (`productText`), care (old plain text, hidden/read-only until removed), **editionText** (`productText` override of the Site settings default), gallery (photo slots), cardPhoto, film, wearWith (photo + ≤ 2 weak piece refs), phase1State, SEO |
| `pieceGroup` | `pieceGroup.<category>.<colour>` from the bootstrap script, otherwise a Sanity id | title (required, e.g. "Concrete Dreams · Hoodie · Black"), featured (optional weak ref to a piece in the group: shown in listings; empty = pick one automatically, stable per UTC day). Members are published pieces whose `group` points here, ordered by N°. |
| `category` | `category-<slug>` | name, slug, order, intro, comingText, SEO |
| `product`, `productVariant`, `collection` | `shopifyProduct-<id>` … | **Written by Sanity Connect, read-only.** All data under `store` (title, slug = handle, status, isDeleted, priceRange, options, variants, metafields, shop.domain; variant: sku, price, option1–3, inventory.isAvailable). No stock quantities. Never created or edited by hand. |
| `formSubmission` | `submission.<uuid>` | **Written by the site.** Notify-me, contact and newsletter requests (see COMMERCE.md §7). Staff set status and notes. |
| `preorder` | `preorder.<sha>` | **Written by the site.** Size reservation (no payment) on upcoming pieces: name, email, phone, piece, colour, size, status (`waiting` → `notified` → `purchased` \| `cancelled`). Deduped by email + piece + size. |
| `customerProfile` | `customer.<shopify id>` | **Written by the site.** Wishlist (weak refs to pieces) and drop-alert / Moments preferences per signed-in customer. |
| `alertLog` | `alert.<kind>.<slug>` | **Written by the site.** One per alert sent (last piece, drop open, piece open), so nothing is sent twice. |
| `infoPage` | `info-<slug>` | title, slug (shipping, returns · terms, privacy, cookies), section (care/legal), order, meta, body (prose: paragraph, h3, bullets, italic/bold, links, notice box, table with optional button, automatic cookie table), SEO |
| `cookieScan` | `cookieScan` | **Written by the weekly cookie scan.** scannedAt, siteUrl, cookies, unknown, violations, status. Editors may only edit `overrides` (name → purpose/duration). |
| `siteRevalidate` | `siteRevalidate.pending` | **Written by the site.** Last Studio change time and the paths waiting for the 5-minute catch-up. |

### `photo` object
A slot that is either a real image (hotspot, alt required, `position` = the design's object-position such as "center 42%", optional `zoom` for the print close-up) or a designed placeholder (`placeholder` label → "[Photo · worn, on model]", `tone` black/ink/ink2/bone). The renderer reproduces the design's placeholder markup exactly while no image is set.

## What is computed, not stored
State of a piece and every stock sentence (Shopify + drop date), drop eyebrows ("Released 2 Oct 2026" / "Opens …"), counts in chips and eyebrows ("2 drops · 6 pieces · 30 numbered", "3 pieces · 2 available"), countdowns, previous/next drop, the announcement text, bag and wishlist counts.

## GROQ (shape, in `apps/web/src/lib/sanity/queries.ts`)
```groq
*[_type == "piece" && handle.current == $handle][0]{
  title, "handle": coalesce(product->store.slug.current, handle.current), "shopify": product->store{status, isDeleted, gid}, number, colour, swatch, reference, cardStory, lead, body, facts, sizeFitText, sizeGuide, careText, care,
  "editionText": coalesce(editionText, *[_id == "siteSettings"][0].pieceDefaults.editionText),
  gallery[]{..., image{asset->{_id, url, metadata{dimensions, lqip}}, hotspot, crop}},
  "opensAt": select(defined(opensAt) && opensAt > drop->opensAt => opensAt, drop->opensAt),
  drop->{code, name, "slug": slug.current, opensAt}, category->{name, "slug": slug.current},
  otherColours[]->{title, "handle": handle.current, swatch, colour},
  film, wearWith{photo, pieces[]->{title, "handle": handle.current, drop->{code, opensAt}, gallery[0], cardPhoto}},
  phase1State, seo
}
```

## Webhook
Filter out site-written types: `!(_type in ["formSubmission", "customerProfile", "alertLog", "preorder", "siteRevalidate"])`.
Also include `product` and `collection` (synced by Sanity Connect): product → the piece that references it (`*[_type=="piece" && product._ref==$id]`) and its drop/category pages.
Sanity → `POST /api/revalidate` (projection `{_type, _id, "slug": coalesce(slug.current, handle.current)}`, secret header). Map: piece → its page, its drop, its category, `/pieces`, `/`; drop → drop page, its pieces, `/`, `/pieces`; category → its page; infoPage/clientCarePage → client-care and legal routes; cookieScan → `/legal/cookies`; siteSettings/homePage/storyPage/shopPages → all pages (full revalidate). Editorial types are queued; cached pages refresh after 5 quiet minutes. `product` and `collection` still revalidate immediately.
