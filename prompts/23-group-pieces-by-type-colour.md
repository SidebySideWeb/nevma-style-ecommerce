# 23 · Group pieces by type + colour (destinations as variants) — on a preview branch

Read first: `AGENTS.md`, `docs/CONTENT-MODEL.md`, `apps/studio/schemaTypes/{documents,singletons}.ts`,
`apps/studio/structure.ts`, `apps/web/src/lib/{piece,drop,pieces,category,home,wishlist,bag}.ts`,
`apps/web/src/lib/sanity/queries.ts`, `apps/web/src/lib/preorder/sizes.ts`,
`apps/web/src/components/{product,drop,archive,home,category}/**`, `apps/web/src/lib/seo.ts`.

## 0 · Branch and preview (do this first)

- Make sure prompt 22 is committed on `main`. Then: `git checkout main && git pull && git checkout -b feature/piece-groups`.
- Push the branch so Vercel builds a **Preview** deployment: `git push -u origin feature/piece-groups`.
  Report the preview URL. Vercel preview protection is on: also create a **shareable link** (Vercel →
  Deployment → Share) so the client can open it without a Vercel account. Don't turn protection off.
- Never merge to `main` or deploy production from this branch without my OK.
- **Sanity is shared** (only the `production` dataset). Every schema change must be **additive** (new types and
  optional fields only, nothing renamed or removed), so production keeps working. Use the **local Studio** from
  this branch (`pnpm --filter studio dev`) to edit groups; do **not** run `sanity deploy` for the hosted Studio
  until merge. `sanity schema deploy` is fine (additive).


## 0b · Safety and fallback (before any `--write`)

1. **Back up production first** (add `backups/` to `.gitignore`):
   `cd apps/studio && npx sanity dataset export production ../../backups/production-before-groups.tar.gz`
   Confirm the file exists and report its size.
2. **Log every write.** `create-piece-groups.ts --write` writes `backups/piece-groups-log.json`: each created
   `pieceGroup` id, and for each piece which fields it set (`group`, and `destination` only if it was empty
   before) with the old and new values.
3. **Undo script** `apps/studio/scripts/remove-piece-groups.ts` (dry run by default, `--write` to apply, prints
   the target dataset and asks to confirm): reads the log, unsets `group` on those pieces, unsets `destination`
   only where the create script filled it, deletes the created `pieceGroup` documents. If the log is missing,
   it falls back to: unset `group` on all pieces and delete all `pieceGroup` docs, and leaves `destination`
   alone. Test it with a dry run right after creating it.
4. Show me the **dry run** of `create-piece-groups.ts` and **wait for my OK** before `--write`.
5. Every script works on published documents and their drafts the same way, and touches no other field.
6. Document the three fallback levels in `docs/EDITORS.md`: undo script → Sanity document history → restore
   the backup (`npx sanity dataset import backups/production-before-groups.tar.gz production --replace`,
   only with my explicit OK).

## Goal

In Shopify nothing changes: each destination × colour stays its own product (own stock, sizes, preorders).
On the site, pieces of the **same type and colour** (e.g. all black hoodies: New York, Dubai, Mykonos, Ibiza…)
appear as **one product with a Destination choice**, and listings show **one card per group**.

## 1 · Sanity (additive, minimal)

Keep it simple: **two fields on the piece** (group, destination), plus a tiny group document so the name and
the listing choice live in one place.

- New document **`pieceGroup`** ("Product group"), only:
  - `title` (string, required), e.g. "Concrete Dreams · Hoodie · Black"
  - `featured` (ref → piece, optional): "Shown in listings. Leave empty to pick one automatically."
    Validation: the featured piece must have this group set.
  - preview: title + "{n} pieces" (count of pieces referencing it).
- `piece`: add **`group`** (ref → pieceGroup, optional, weak), title "Group", description "Pieces with the
  same group show as one product with a choice between them (e.g. all black hoodies)." Warning if pieces in the
  same group have different category or colour.
- Group members = all published pieces whose `group._ref` is the group, ordered by `number`.
- `piece`: add **`destination`** (string, optional), title "Destination", description "Shown as the choice on
  the product page, e.g. New York. Needed when the piece has a group." Validation: warning if `group` is set
  and `destination` is empty; error if two pieces in the same group have the same destination.
- The choice chip shows `destination`; fallback (only if empty): text in brackets in the title, then the full
  title.
- Structure: "Product groups" list under the pieces section; the group document shows its pieces as a read-only
  list (simple custom input or a document list pane filtered by `group._ref`).
- **Bootstrap script** `apps/studio/scripts/create-piece-groups.ts` (dry run by default, `--write` to apply,
  print the target dataset and ask to confirm):
  - group existing pieces by `category` + `colour` (case-insensitive, trimmed);
  - for each set of ≥ 2 pieces create one `pieceGroup` (title `{collection} · {Category} · {Colour}`) and set
    `group` on those pieces;
  - fill **empty** `destination` only, from the first source that gives one: (1) text in brackets in the
    **Shopify** product title (`product->store.title`, Sanity Connect), (2) the Shopify handle / Sanity handle,
    matching a known list (New York, Dubai, Mykonos, Ibiza, London, Athens, Paris, Milan, Tokyo, Los Angeles,
    Miami, Barcelona…; extend from the data), (3) the airport code in `reference` (e.g. `NS-001-HD-EWR-ORG` →
    EWR → New York; JFK/EWR/LGA → New York, DXB → Dubai, JMK → Mykonos, IBZ → Ibiza, LHR/LGW/LDN → London,
    ATH → Athens). If nothing matches, leave it empty and list the piece as "needs destination";
  - touch no other piece field and nothing in Shopify;
  - print the proposed groups (title + each member with its proposed destination and which source gave it)
    before writing.

## 2 · Which piece a listing shows

`pickListingPiece(group, now)`:
1. `featured` if set **and** visible (published in Sanity; not deleted in Shopify).
2. Otherwise "random" but **stable**: seeded by `group._id + current UTC date`, chosen among pieces that are
   available or upcoming (fallback: any piece). Stable per day so ISR caches, crawlers and repeat visits see the
   same card; it changes daily. Don't use `Math.random()` per request.
Pieces with no group behave exactly as today (a group of one).

## 3 · Listings: one card per group

Apply to: drop page (`DropPieces`), `/pieces` (all filters), category pages, home (ThePieces, Hero pieces,
Signal teasers), product page related rows ("Find more", "Wear it with": exclude the current piece's siblings),
wishlist "you may also like" if present.
- Card shows the picked piece (photo, title, price).
- Under the title a small line: "{n} destinations" (string in `ui.ts`).
- Card state = best state in the group (available > last one > coming > sold out); price = picked piece's price,
  or "From £x" if prices differ.
- Card links to the picked piece's page.
- Filters (`/pieces?filter=…`): a group matches if **any** of its pieces matches; the card then shows a matching
  piece. Counts in filter labels count groups.
- Size rows on the drop page (prompt 22) use the picked piece's sizes.

## 4 · Product page: Destination choice

- On `/pieces/<handle>` of a grouped piece, above sizes: label "Destination" + one chip per sibling
  (`destination`, see section 1), current one selected, in group order. Sold-out siblings struck through, upcoming marked
  "Coming". Use the `s-chip` styles; keyboard and screen-reader friendly (`aria-current` on the selected one).
- Each chip links to the sibling's page (`/pieces/<sibling-handle>`), keeping `?size=` if that size exists
  there. Progressive enhancement: with JS, swap gallery, title, price, sizes, stock and buy box without a full
  reload (fetch the sibling's data from a small JSON endpoint or pre-render siblings' data), update the URL with
  `history.replaceState`, keep scroll position. Without JS the links still work.
- Title: show the group title style "{Design} · {Type} · {Colour}" + the destination as a line under it (or
  inside the eyebrow) — keep it close to the current design.
- Keep the existing colour swatches (`otherColours`): they now point to the same destination in the other colour
  group when it exists, else to that group's picked piece.
- Preorder modal, add-to-bag, wishlist, notify: all act on the **currently selected** piece (unchanged logic).

## 5 · SEO

- Each piece keeps its own URL and canonical (each destination is a real, different product).
- JSON-LD: on a grouped piece, output a `ProductGroup` (name = group title, `variesBy` = destination + size,
  `hasVariant` = sibling `Product`s with url, image, offers) alongside the current `Product`.
- Sitemap unchanged (all pieces).

## 6 · Tests and preview check

- Unit: grouping script grouping logic, destination bootstrap (all three sources + no match) and chip fallback, `pickListingPiece` (featured, featured hidden,
  stable per day, prefers available/upcoming), listing de-duplication on each listing type, filter matching,
  JSON-LD shape.
- Playwright on the preview: drop page shows one card per group; switching destination updates price/sizes/
  stock and URL; keyboard-only selection; mobile 390px.
- `pnpm -r typecheck`, `pnpm -r test`, Studio builds.
- Run the bootstrap script as a **dry run** and paste the proposed groups in your summary. Run `--write` only
  after I confirm.
- Update `docs/CONTENT-MODEL.md`, `docs/EDITORS.md` (how to set a piece's group and destination, create a group, choose the featured piece), `docs/DECISIONS.md`.
- Commit on the branch: "Group pieces by type and colour with destination choice". Push and give me the preview
  link and the share link.
