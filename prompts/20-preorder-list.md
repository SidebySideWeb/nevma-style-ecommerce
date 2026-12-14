# 20 · Preorder list (reserve a size, no payment)

Read first: `AGENTS.md`, `docs/COMMERCE.md`, `docs/CONTENT-MODEL.md`, `docs/DECISIONS.md`,
`apps/web/src/components/product/PieceBlock.astro`, `apps/web/src/lib/piece.ts`, `apps/web/src/content/ui.ts`,
`apps/web/src/lib/server/{form-handlers,forms,sanity-write,resend}.ts`, `apps/web/src/lib/server/jobs/*`,
`apps/web/src/lib/server/shopify-webhook.ts`, `apps/web/src/emails/*`,
`apps/studio/schemaTypes/{requests,shopify,documents}.ts`, `apps/studio/structure.ts`, `apps/studio/sanity.config.ts`.

## What the client agreed

"Preorder" here means **a reservation of interest with a size. No payment is taken.** When the size becomes
available, the customer is emailed and buys through the normal bag → Shopify checkout → Viva.

1. On an **upcoming** product page the visitor sees the sizes (as today: Shopify variants, see "Sizes" below).
2. The "Notify me" button on upcoming product pages is replaced by **"Preorder"**.
3. "Preorder" opens a **modal**: choose a size (same chip design as the PDP size selector), first name, last name,
   email, phone.
4. The modal shows the piece title and **colour**, and the line: "We'll email you as soon as this piece is
   available in your size."
5. On submit, the modal shows an **inline success message** in place of the form: "We have your preorder for
   {title} · {colour} · size {size}. We'll email you as soon as it's available."
6. A **confirmation email** is sent with the details of the choice.
7. In Sanity there is a **report** of all preorders (by piece, colour and size), with an **Excel export**.
8. When the size becomes available, the customer gets an email (see section 6).

All copy in English. Keep every string in `content/ui.ts` / `emails/copy.ts` so NEVMA can review it.

## Scope

- Replaces notify-me **only on upcoming product pages** (drop not open, piece's own `opensAt` in the future,
  or the Shopify product not yet published). Sold-out pieces keep "Notify me about the next drop". The home and
  drop-level drop notify forms stay as they are.
- No payment, no stock hold, no Shopify order is created by a preorder.

## 1 · Sizes on upcoming pages

Keep today's order of sources (Storefront variants → `sizeGuide.sizes`), and add the **Sanity Connect
`productVariant` documents** of the linked product as the middle source (they exist even when the product is not
published on the Headless channel):
`product->store.variants[]->store{gid, title, option1, option2, option3, isDeleted}` (skip deleted ones) → the
value of the option named "Size" (check `product->store.options` for which option index is Size), in Shopify's
order. Store each size's **variant GID** when known (needed in section 6 and for the
prefilled bag link). If no source gives sizes, the Preorder button is still shown and the modal shows a
"Size" select with the size-guide sizes; if there are none at all, hide the size field and save `size: null`.

## 2 · Sanity: `preorder` document (apps/studio)

New document type in `requests.ts`, written only by the site with `SANITY_WRITE_TOKEN`. ID `preorder.<uuid>`
(the "." keeps it private). Fields (read-only in Studio except `status` and `internalNote`):

`createdAt`, `updatedAt`, `piece` (weak ref), `pieceTitle`, `handle`, `colour`, `reference`, `drop` (weak ref),
`dropCode`, `size`, `variantGid`, `firstName`, `lastName`, `email` (lowercased), `phone` (as typed + normalised
E.164 when parseable, default region GR), `marketingOptIn` (boolean, optional checkbox "Also send me the NEVMA
Style letter"), `status` (`waiting` → `notified` → `purchased` | `cancelled`), `notifiedAt`, `purchasedAt`,
`orderName`, `internalNote`.

- **One preorder per email + piece + size.** Submitting again updates the existing document (new name/phone,
  `updatedAt`) instead of creating a duplicate, and still shows success.
- Preview: `{firstName} {lastName} · {pieceTitle} · {colour} · {size}` with status as subtitle.
- Structure: under "Requests and customers" add **"Preorders"** (list, newest first) with sub-lists by status, and
  the **Preorders report** tool (section 7).
- Studio roles: only administrators/editors can read preorders (they hold phone numbers). Keep the existing rule
  that staff may delete a customer's data on request.
- Update `docs/CONTENT-MODEL.md` and `docs/EDITORS.md`.

## 3 · Product page UI (apps/web)

- `PieceBlock.astro`: on upcoming pages the CTA becomes a primary button **"Preorder"** (same position and style
  as today's notify button). Sizes stay visible as reference, as now.
- New `PreorderModal.astro` (+ a small client script, no framework):
  - Header: eyebrow "Preorder", title `{pieceTitle}`, line "Colour · {COLOUR}".
  - Size chips using the PDP chip styles (`s-chip`), single choice, required; if the visitor had a size chip
    selected on the page, preselect it.
  - Fields: First name, Last name, Email, Phone (`type="tel"`, `autocomplete` set), all required; optional letter
    opt-in checkbox; hidden `pieceId`, `handle`, `variantGid`; honeypot; Turnstile (as the other forms).
  - Note under the button: "No payment now. We'll email you as soon as this piece is available in your size."
    plus a link to the privacy policy.
  - Submit with `fetch` to `/api/preorder` (JSON response); show field errors inline; on success replace the form
    with the success message (section "What the client agreed", 5) and a "Close" button. Focus moves to the
    message.
  - Accessible dialog: `<dialog>` or `role="dialog"` with `aria-modal`, labelled title, focus trap, Esc and
    backdrop close, focus returns to the Preorder button, body scroll locked. Full-screen sheet under 600px wide.
  - Without JavaScript the button links to `/pieces/<handle>/preorder`, a plain page with the same form that posts
    normally and redirects back with `?preorder=ok`, showing the same success message.
- Style: follow `docs/DESIGN-SYSTEM.md` (bone ground, 6px radius, Montserrat uppercase labels, Nunito Sans body).
  No new colours or fonts.

## 4 · Server: `/api/preorder`

`handlePreorder` in `form-handlers.ts`, same pipeline as notify: rate limit (5/min/IP), honeypot, zod
(`preorderSchema` in `forms.ts`), Turnstile, then:

1. Load the piece from Sanity by `pieceId`; refuse (400) if it does not exist or is **not upcoming**
   (if it has become buyable meanwhile, return `{ ok: false, reason: 'available', href }` and the modal says
   "Good news: it's available now." with a link to the piece).
2. Check the size is one of the piece's sizes.
3. Upsert the `preorder` document (dedupe rule above).
4. Send the confirmation email (section 5). An email failure must not fail the request.
5. Respond `{ ok: true }` (JSON) or redirect (no-JS).

Never log full phone numbers or emails; mask them in logs.

## 5 · Emails (`emails/copy.ts`, `templates.ts`, existing `brandHtml` shell)

- `preorderConfirm` · subject `Preorder received · {pieceTitle}`.
  Body: greeting with first name; a details block (Piece, Colour, Size, Drop code, Reference); "No payment has
  been taken. We'll email you as soon as {pieceTitle} is available in size {size}; then you can buy it through
  the shop as usual."; "Changed your mind? Reply to this email and we'll remove you." + sign-off.
  CTA "See the piece" → `/pieces/<handle>`.
- `preorderAvailable` · subject `Available now · {pieceTitle}, size {size}`.
  Body: "{pieceTitle} in {colour}, size {size}, is available now." + "Numbered pieces go fast; this email does not
  hold one for you." CTA "Buy it now" → `/pieces/<handle>?size=<size>` (the PDP preselects that size; add that
  support if missing).
- Optional internal email to `CLIENT_CARE_TO` for each new preorder: subject `New preorder · {pieceTitle} ·
  {size}` with all fields. Controlled by env `PREORDER_NOTIFY_STAFF=1`.
- Tests for both renderers (subject, text, no unescaped HTML).

## 6 · "Available now" notification (webhook + cron)

Trigger when a preordered **size** becomes buyable:
- Shopify webhooks already handled in `/api/shopify/webhook` (`products/update`, `inventory_levels/update`):
  after the existing work, call `processPreordersForProduct(productGid)`.
- The drops cron (`/api/cron/drops`, every 5 minutes) also runs `processPreorders()` for all pieces that have
  `waiting` preorders, as a safety net.

`processPreorders…`:
1. For each piece with `waiting` preorders, read the live edition (server-side commerce provider, same as
   `loadPieceEdition`). Continue only if the piece is **not upcoming** (published on Headless, has a price, its
   drop/piece open date has passed).
2. For each size with `quantityAvailable > 0`: email every `waiting` preorder of that size **once**
   (`logAlertOnce('preorder-available', <preorderId>)`; add `'preorder-available'` to the `alertLog` kind list),
   then set `status: 'notified'`, `notifiedAt`.
3. Sizes still at 0 stay `waiting` (they'll be emailed if stock is added later).
4. Revalidate nothing extra (stock is already live on the page).
- Optional, behind env `PREORDER_EARLY_ACCESS_MINUTES` (default 0): if set and the piece's open date is in the
  future but the product is already published with stock, send the emails that many minutes before opening and
  allow those customers to buy early via a signed, expiring link (`/pieces/<handle>?size=M&ea=<token>`). Only
  build this if it fits cleanly; otherwise leave a TODO in `docs/OPEN-QUESTIONS.md`.

**Mark as purchased:** in the Shopify `orders/create` webhook (add the subscription if missing), for each line,
find `waiting`/`notified` preorders with the same email + variant GID (or handle + size) and set
`status: 'purchased'`, `purchasedAt`, `orderName`. This is what makes the report's conversion column work.

## 7 · Preorders report in Sanity Studio + Excel export

Add a Studio **custom tool** "Preorders" (`apps/studio/tools/preorders/`, registered in `sanity.config.ts`,
also linked from the structure). React, using `useClient({ apiVersion: '2026-10-01' })` and Sanity UI.

- **Filters:** drop, piece, status (default: waiting + notified), date range.
- **Summary table:** one row per piece → colour → size, columns: Waiting, Notified, Purchased, Cancelled, Total,
  Conversion % (purchased / notified). Totals per piece and a grand total. Sizes ordered as in Shopify.
- **Detail table:** all matching preorders (date, name, email, phone, piece, colour, size, status, order), with
  search, sortable columns, and a link to open each document.
- **Export to Excel:** button "Export .xlsx" creates a workbook with two sheets, "Summary" and "Preorders",
  using a small, maintained client-side library (e.g. `write-excel-file`; do not use the unmaintained npm `xlsx`
  0.18.x). File name `nevma-style-preorders-YYYY-MM-DD.xlsx`. Also "Export .csv" (UTF-8 with BOM so Greek names
  open correctly in Excel).
- Only users with read access to `preorder` see data (the tool uses the logged-in user's token).

## 8 · Privacy and retention

- Privacy policy (Sanity `legal`/policy content): add a short paragraph on preorders (what we store: name, email,
  phone, chosen piece and size; why: to tell you when it's available; how long: see below; how to remove: reply
  or contact client care). Flag the text for NEVMA to confirm in `docs/OPEN-QUESTIONS.md`.
- Retention job (existing `/api/cron/retention`): delete `preorder` docs with status `notified`/`cancelled`
  older than 6 months and `purchased` older than 6 months; `waiting` older than 12 months.
- `marketingOptIn` only adds them to the letter if they ticked it (reuse the subscribe handler).

## 9 · Tests and fidelity

- Unit: schema validation (required fields, email, phone, size must belong to the piece), dedupe/upsert, refuse
  when not upcoming, email renderers, `processPreorders` (only sizes in stock, once per preorder, status
  updates, idempotent), `orders/create` → purchased, report aggregation function (put it in a pure helper with
  tests), CSV/XLSX row builders.
- Playwright: open modal, keyboard-only flow, validation errors, success state, Esc closes and focus returns,
  mobile sheet at 390px.
- Fidelity: the upcoming PDP button label changes from "Notify me" to "Preorder". Update the design reference
  (`design/build` upcoming product page + `text.json`/`blocks.json`), regenerate, and keep all other pages
  passing unchanged. The modal is new and has no reference: match the design system and add a screenshot of it
  (1440 and 390) to `docs/FIDELITY.md` for sign-off.

## Done when

- `pnpm -r typecheck`, `pnpm -r test`, `pnpm test:fidelity` green; Studio builds; schema deployed.
- On preview: on an upcoming piece, preorder size M → inline success, confirmation email received, the preorder
  is in Studio and in the report; submit again with the same email/size → no duplicate.
- Publish the product in Shopify with stock only in L → only L preorders are emailed; add M stock → M preorders
  are emailed within 5 minutes; each person gets one email.
- Buy through checkout with a preordered email → the preorder shows "purchased" with the order number; the
  Excel export opens in Excel with both sheets and correct Greek characters.
- Docs updated: `COMMERCE.md` (preorder flow), `CONTENT-MODEL.md`, `EDITORS.md` (how to read the report and export),
  `DECISIONS.md` (new entry: preorder = reservation without payment), `ACCEPTANCE.md`.
