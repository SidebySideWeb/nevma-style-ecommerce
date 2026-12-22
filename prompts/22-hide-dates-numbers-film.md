# 22 · Hide drop dates, edition numbers and the edition film (client request)

Read first: `AGENTS.md`, `apps/studio/schemaTypes/{singletons,documents}.ts`, `apps/web/src/content/ui.ts`,
`apps/web/src/lib/commerce/format.ts`, `apps/web/src/lib/{home,drop,category,pieces,piece,chrome,bag,wishlist,story}.ts`,
`apps/web/src/lib/account/load.ts`, `apps/web/src/components/**` (home/Hero, home/Signal, home/ThePieces,
drop/DropPieces, archive/PiecesList, commerce/*Meter*, product/PieceBlock, product/FilmBlock,
account/AccountBlock), `apps/web/src/pages/pieces/[handle].astro`, `apps/web/src/emails/*`.

## Goal

The client wants these **hidden on the whole site, not deleted**. All data stays in Sanity and Shopify, and each
item can be switched back on later from the Studio without code changes.

1. **Drop / release dates**: no date anywhere a visitor can see it (drop pages, home, related/"Find more" cards,
   category and /pieces cards, announcement bar, bag, account, wishlist, product page).
2. **Edition numbers and counts**: no "N° 01", "Edition of 5", "1 of 5 left", "All 5 have found a home",
   "numbered N° 1 to 5 at packing", or similar copy anywhere.
3. **"The art of the edition / One number, written by hand"** film section: hidden on all product pages.
4. **Drop header eyebrow** "STYLE 001 · DEFINITION · RELEASED 15 FEB 2027" → `STYLE 001 · DEFINITION ·
   RELEASED SOON` while the drop is upcoming, and `STYLE 001 · DEFINITION` (no date) once it is open.
5. **"N° 01" tag** on the product image cards on the drop page (and the same tag on /pieces, category, home):
   removed.

## 1 · Switches in Sanity (siteSettings)

Add an object `display` to the site settings singleton, group "Display", with booleans (all default **false**):

- `showDropDates` — "Show drop / release dates and countdowns"
- `showEditionNumbers` — "Show edition numbers (N°) and edition counts (Edition of 5, x left)"
- `showEditionFilm` — "Show 'The art of the edition' film on product pages"

Set them to false in production (patch the published siteSettings; dry-run first, print the patch, ask me to
confirm, never touch other fields). Fetch `display` in the shared settings query and expose one typed helper,
e.g. `getDisplayFlags()`, used everywhere below. Missing values count as false.

## 2 · Dates (when `showDropDates` is false)

- Do not delete `opensAt` or any date logic. Upcoming vs open state, server guards, cron jobs, notify/preorder
  emails timing all keep using the real dates. Only the **visible text** changes.
- Replace every visible date string with neutral copy (put all strings in `content/ui.ts`):
  - upcoming: "Released soon" / "Coming soon" (use whichever the existing component uses; eyebrow uses
    `RELEASED SOON`).
  - open: drop the date part entirely (no "Released …", no "Drop · 15 February 2027").
  - announcement bar "· drops 15 Feb at 18:00" → "· coming soon".
  - "Price revealed at <date>" on cards → "Price revealed soon".
  - account "next drop" line, bag "next date" line, wishlist and story pages: no date.
- **Countdowns** (home Signal, product page countdown, any `data-opens-at` timer) reveal the date, so hide them
  and show the "Coming soon" label in their place. Keep their reserved height so layouts don't jump.
- Emails: in notify/preorder confirmations, remove the date ("We'll email you the moment it opens").
- Find every caller of `formatReleasedLong`, `formatReleasedShort`, `formatDayMonth`, `formatDayMon`,
  `formatAnnounceDateTime`, `formatOpensDayAtTime`, `countdownParts` and route visible output through one helper
  (e.g. `releaseLabel(opensAt, flags, now)`) so the switch lives in one place.
- SEO / structured data: do not output release dates in JSON-LD or meta for now.

## 3 · Edition numbers and counts (when `showEditionNumbers` is false)

- Remove the `numberLabel` ("N° 01") tags from drop, /pieces, category and home cards
  (`lib/drop.ts`, `lib/pieces.ts`, `lib/category.ts`, `lib/home.ts` `mark: 'N°'`, related cards on the product
  page). Remove the "N°" column in account order lists (`ui.colNo`, `AccountBlock`) and "N° {n} · {code}".
- Hide edition counts and their copy regardless of `editionSize`: "Edition of 5", "x of 5 left", "Last piece of
  five", "All 5 have found a home", "numbered N° 1 to {size} at packing" (ui.ts line with
  "Live from our stock · numbered …" → "Live from our stock"), bag-drawer notes that mention numbers.
- **Edition meters (pips)**: they show 5 dots = edition size. Hide the meter and keep only the state label
  ("Available", "Last one", "Sold out", "Coming"). Keep "Last one" (stock-based) unless it mentions a number.
- Keep the internal `number` and `editionSize` fields and all sorting by number.
- The product page accordion "The edition" is editor text; leave it, but list in your summary any default text
  that mentions numbers so I can ask the client.

## 4 · Edition film (when `showEditionFilm` is false)

- `pages/pieces/[handle].astro`: don't render `<FilmBlock>` at all (no empty section, no spacing left behind,
  no video/poster request). Keep the Sanity film fields and the site-wide default film untouched.


## 5 · Correct size info on the drop page piece rows

**Bug:** on the drop page (`components/drop/DropPieces.astro`, data from `lib/drop.ts`), an **upcoming** piece
shows "No sizes left. This piece will not be made again." because `sizeSummary(c.variants, { includeGone: true })`
is built from Storefront variants, which are empty or 0 before the product is published.

Fix, using the **same size sources as the product page** (`mergePieceSizes` / `sizesFromConnect` in
`lib/preorder/sizes.ts`: Storefront variants → Sanity Connect variants → `sizeGuide.sizes`, in Shopify order).
Fetch what `drop.ts` needs for that in `dropQuery` (Connect variants + `sizeGuide.sizes`). Replace the
one-line summary with a size row per piece, by state (all strings in `content/ui.ts`):

- **upcoming:** "Sizes" label + the sizes as plain chips/text (e.g. `S · M · L · XL`), and "Coming soon".
  Never "No sizes left" or "will not be made again".
- **available / last-piece:** the sizes in stock as normal chips, sizes at 0 shown struck through / muted with an
  accessible label ("M, sold out"). Under `showEditionNumbers` = false don't show per-size counts;
  "Last one" for a size with 1 left is fine.
- **sold-out:** "Sold out" (keep "This piece will not be made again." only when all sizes are 0).
- If no size source exists at all: show nothing (no misleading line).
- Chips here are informational links to `/pieces/<handle>?size=<size>` (PDP preselects the size), styled with
  the existing `s-chip` look at the card's smaller scale; no add-to-bag on the drop page.
- Apply the same `sizeSummary` fix anywhere else the same wrong line can appear for upcoming pieces
  (category, /pieces, home ThePieces, wishlist, bag).

Also hide **"Piece 02 of 27"** (`ui.drop.pieceOf`) under `showEditionNumbers` = false — it is a numbered
position. Keep the piece title as the first line.

Tests: unit tests for the new size-row builder (upcoming with Connect sizes, upcoming with sizeGuide only,
available with mixed stock, all sold out, no sources). Check an upcoming, an open and a sold-out piece on the
live drop page after deploy.

## 6 · Checks

- Grep the built HTML of: home, one drop page, /pieces, one category, an upcoming piece, an open piece, a
  sold-out piece, bag (with an item), account pages, and the notify/preorder email renderers, for: month names,
  `/20\d\d/`, `N°`, `Edition of`, `of 5`, `opens at`, `countdown`. Report what's left (should be nothing visible).
- Flip each flag to true in a local test (env override or test fixture) and confirm the old output returns.
- Unit tests for `releaseLabel` and the flag helper; update existing tests that expect dates or N°.
- `pnpm -r typecheck`, `pnpm -r test`, Studio builds; deploy schema **and** the Studio (`npx sanity deploy`)
  so the new switches appear.
- Update `docs/EDITORS.md` (where the three switches are and what they do) and `docs/DECISIONS.md`.
- Commit: "Hide drop dates, edition numbers and edition film behind Studio switches".
