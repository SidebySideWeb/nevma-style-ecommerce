# 21 · Rich text for "Size and fit" and "Care" on product pages

Read first: `AGENTS.md`, `apps/studio/schemaTypes/{documents,objects}.ts`, `apps/web/src/lib/sanity/prose.ts`
(+ its types and tests), `apps/web/src/lib/piece.ts`, `apps/web/src/lib/preorder/sizes.ts`,
`apps/web/src/lib/sanity/queries.ts`, `apps/web/src/components/product/AboutThisPiece.astro`,
`docs/CONTENT-MODEL.md`, `docs/EDITORS.md`.

## Problem

On the piece page, the "Size and fit" accordion only shows the size table (`sizeGuide`), and editors are typing
sentences into table cells to get free text. "Care" is a plain `text` field, so editors type
`COMPOSITION … CARE * Machine wash … * Do not bleach …` on one line. Both need a small rich text editor.

## 1 · Schema (apps/studio)

1. In `objects.ts`, add a new array type **`productText`** (title "Text"), a small Portable Text editor:
   - styles: Paragraph (`normal`), Small heading (`h4`).
   - lists: Bullets (`bullet`), Numbers (`number`).
   - decorators: Bold (`strong`), Italic (`em`).
   - annotation: Link (`href`, string, URL or path; validation: starts with `/`, `https://` or `mailto:`).
   - No images, tables or notices.
2. `piece` document, group `details`:
   - Add **`sizeFitText`** (`productText`), title "Size and fit · text", description "Fit notes, model
     size, how it runs. Shown above the size table." Place it directly above `sizeGuide`.
   - Keep **`sizeGuide`** (table) exactly as it is, but update its description: "Optional measurements table.
     Sizes must match the Shopify size names. Leave the rows empty if you only need text." The `sizes` list is
     still used by the preorder and upcoming pages; do not remove or rename it.
   - Add **`careText`** (`productText`), title "Care", description "Composition and care instructions. Use
     bullets for each instruction."
   - Keep the old **`care`** field in the schema for now, but `hidden: ({ document }) => !document?.care`,
     `readOnly: true`, title "Care (old plain text, being replaced)", so nothing is lost before migration.
3. Optional site-wide defaults: if `siteSettings` / `pieceDefaults` has a default care or fit text, give it
   the same `productText` type with the same pattern (new field + hidden old field).

## 2 · Migration (one-off, idempotent)

Add `apps/studio/migrations/care-to-rich-text` (Sanity `defineMigration`) or a script in `apps/studio/scripts/`:

- For every `piece` with a string `care` and no `careText`: build `careText` from it:
  - Split on line breaks first. If a line contains ` * ` (or starts with `*`, `-`, `•`), turn the parts after
    the first into **bullet** list items and the first part into a paragraph.
  - Turn a leading upper-case word followed by text (e.g. `COMPOSITION (hoodies) 70% Cotton…`,
    `CARE …`) into a paragraph starting with that word in **bold** ("Composition", sentence case).
  - Everything else → plain paragraphs.
- Then `unset(['care'])`. Run a dry run first and print a before/after for each piece; never touch drafts and
  published documents differently (migrate both).
- Do the same for any default care text in settings.
- Do **not** migrate `sizeGuide` rows automatically: just list (in the dry-run output) pieces whose size table
  rows look like text (one row, cells that are not numbers), so the editor can move that text into
  `sizeFitText` by hand.
- Document how to run it in `docs/EDITORS.md` (dry run, then real run, then deploy schema without the old
  field in a later prompt).

## 3 · Query, data layer, rendering (apps/web)

- `queries.ts`: fetch `sizeFitText` and `careText` (with `markDefs`), keep `care` as fallback.
- `piece.ts`: `sizeFit: ProductText | null`, `care: ProductText | null`. If `careText` is empty but the old `care`
  string exists, convert it to a single paragraph block at read time, so the page never goes blank during the
  migration.
- Rendering: extend `lib/sanity/prose.ts` (or add `renderProductText` beside it, reusing the same escaping and
  mark logic) to output **h4, numbered lists and nested-safe bullet lists**. Links: internal paths as-is,
  external links with `rel="noopener"` and `target="_blank"`. Keep it a pure function with unit tests
  (escaping, marks order, lists, empty input → '').
- `AboutThisPiece.astro`:
  - **Size and fit** accordion: render `sizeFit` text first, then the table only if `sizeGuide.rows` has at
    least one row with a value. If both are empty, hide the whole accordion item.
  - **Care** accordion: render `care` rich text; hide the item if empty.
  - Typography inside both, matching the existing accordion text: body 15px / 1.6 Nunito Sans `#3E3B35`;
    paragraphs `margin: 0 0 12px`; `h4` = the design's small label style (Montserrat 500, 12px, letter-spacing
    0.22em, uppercase, `#0B0B0C`, margin 18px 0 8px, first one margin-top 0); lists `padding-left: 18px`,
    items `margin: 0 0 6px`; bold `#0B0B0C` weight 600; links underlined in ink. Last element margin-bottom
    22px (the accordion's current bottom spacing). Add these as a scoped class (e.g. `.s-ptext`) in the
    product page CSS; no inline-style soup.

## 4 · Tests and checks

- Unit: renderer (paragraph, h4, bullet/number lists, bold/italic/link, escaping), care fallback (string →
  block), accordion visibility rules, migration transform (feed it the exact string from the screenshot:
  `COMPOSITION (hoodies) 70% Cotton, 30% Polyester CARE * Machine wash at 30°C on a gentle cycle. * Wash inside
  out with similar colors. * Do not bleach. * Do not tumble dry. * Lay flat to dry. * Iron at low temperature.
  * Do not iron directly on print.` → a "**Composition** (hoodies) 70% Cotton, 30% Polyester" paragraph, a
  "**Care**" paragraph and a 7-item bullet list).
- `pnpm -r typecheck`, `pnpm -r test`, Studio builds, `pnpm test:fidelity` green (the design reference uses plain
  paragraphs; a piece with a single paragraph must still match it).
- Deploy the schema; run the migration dry run and paste its output in the PR / summary; run it for real after
  review.

## Done when

- Editors see a small toolbar (paragraph/heading, bold, italic, link, bullets, numbers) for "Size and fit ·
  text" and "Care" in the piece's Details tab.
- The piece page shows formatted fit notes above the size table, and care as a short intro + bullet list.
- No piece lost its care text; old `care` is migrated and hidden.
- `docs/CONTENT-MODEL.md`, `docs/EDITORS.md` (with a screenshot of a well-formatted care block) and
  `docs/DECISIONS.md` updated.
