# 19 · Open date per piece (a piece can open later than its drop)

Read first: `AGENTS.md`, `docs/COMMERCE.md` (section 4, edition states), `docs/CONTENT-MODEL.md`,
`apps/web/src/lib/commerce/edition.ts`, `apps/web/src/lib/piece.ts`, `apps/web/src/lib/sanity/queries.ts`,
`apps/web/src/lib/server/form-handlers.ts`, `apps/web/src/lib/server/jobs/{drops,wire}.ts`, `apps/web/src/emails/*`.

## Goal

Today "upcoming" is decided by the **drop's** `opensAt`. Add an optional `opensAt` on each **piece** so one piece
can open later than the rest of an already-open drop, with its own countdown, its own notify-me, and its own
"it's open" email. Nothing else about the design changes: a later piece looks exactly like a piece of an
upcoming drop does today (dashed meter, countdown, notify form, no size chips or buy button).

## Rule (one place)

`effectiveOpensAt(piece) = piece.opensAt ?? piece.drop.opensAt`.
Only a date **later** than the drop's counts; a piece can never open before its drop. Use the effective date
everywhere the code now passes `drop.opensAt` into `describeEdition` / `editionState` / `loadPieceEdition`.

## 1 · Sanity schema (apps/studio)

- `piece`: add `opensAt` (datetime, group `main`, after `drop`), title "Opens (only if later than the drop)",
  description: "Leave empty to open with the drop. Set a later date and time (Athens time is shown) for a piece
  that opens on its own."
- Validation (warning, not error): if set and not later than `drop->opensAt`, warn "This is not later than the
  drop, so it has no effect."
- Structure/preview: when `opensAt` is in the future, show "Opens <date>" as the preview subtitle.
- Update `docs/CONTENT-MODEL.md` and `docs/EDITORS.md` (how to schedule a later piece, checklist in section 5).
- Deploy the schema (`sanity schema deploy` / the repo's script) and regenerate types if the repo uses TypeGen.

## 2 · Queries and data layer (apps/web)

- In every GROQ projection that returns a piece together with `drop->{... opensAt}` (piece page, drop page,
  home pieces/hero, category and `/pieces`, bag meta in `lib/bag.ts`, wishlist/account), also return
  `"opensAt": select(defined(opensAt) && opensAt > drop->opensAt => opensAt, drop->opensAt)` as the piece's
  effective date. Keep `drop.opensAt` for drop-level copy (drop countdown, announcement bar, "drops <date>").
- Pass the piece's effective date (not the drop's) into `describeEdition`, `loadPieceEdition`, `PieceMeter`,
  `PieceTag`, `HeroPieceMeter`, `ThePieces`, category `ComingPiece`, bag lines.
- `lib/piece.ts` `mapPiece`: `opensAt` = effective date; the countdown uses it; the eyebrow/strings that say
  when it opens use it.
- Drop page and home: a drop is "open" by its own date; inside an open drop, a later piece renders as upcoming
  (dashed meter, "Opens <day>" line, link to its page). Do not change the drop's own countdown or state.
- `/pieces` "upcoming" filter includes later pieces of open drops.

## 3 · Can't be bought early (server guard)

`/api/cart` add and `/api/checkout`: before adding a variant or redirecting to checkout, look up the piece by
its Shopify handle and refuse if its effective date is in the future (same error/notice as an unavailable
line). Shopify publishing stays the editor's job, but the site must not sell a scheduled piece even if it is
already published in Shopify.

## 4 · Notify-me per piece

- Piece page: when the piece is upcoming **because of its own date** (drop already open), the notify form posts
  `pieceId` (the Sanity piece `_id`) and **no** `dropId`. When the whole drop is upcoming, keep today's
  behaviour (posts `dropId`). Sold-out → next drop stays as today.
- Also fix today's gap: a piece that shows as upcoming only because its Shopify product is unpublished, inside an
  open drop, must also post `pieceId`, not the (already open, already alerted) drop's id. Otherwise the sign-up
  is never emailed.
- `handleNotify`: when only `pieceId` is given, look up the piece (`title`, `handle`, effective date) and send a
  new confirmation `renderPieceNotifyConfirm(title, openDayTime)`. Store the submission with the piece ref
  (as today).

## 5 · "It's open" email per piece (drop job)

In `lib/server/jobs/drops.ts` + `wire.ts` (cron `/api/cron/drops`, every 5 minutes):

1. Drop pass (existing): when a drop opens, email subscribers of the drop and of its pieces **except** pieces
   whose effective date is still in the future; those subscriptions are kept, not deleted.
2. Piece pass (new): find pieces that have at least one `formSubmission` with `form == "notify" && piece._ref == ^._id`
   and whose effective date has passed. For each, check the live edition state with the commerce provider
   (`loadPieceEdition` logic, server side). Only when the state is `available` or `last-piece` (published and in
   stock in Shopify): `logAlertOnce('piece-open', handle)`, send `renderPieceOpen(title, url)` once per unique
   email, delete those submissions, revalidate `/pieces/<handle>`, its drop page, `/` and `/pieces`.
   If the date passed but Shopify still shows it as unpublished/no stock, do nothing and try again next run
   (log one line). This also covers the unpublished-without-date case: subscribers are emailed when the piece
   actually becomes buyable.
3. Extend the `alertLog` kind union with `'piece-open'`.

## 6 · Emails (`src/emails/copy.ts`, `templates.ts`)

Add, in the same voice and layout as the existing ones:
- `pieceNotifyConfirm`: subject `You’re on the list · {title}`; body: "We’ll email you the moment {title} opens,
  {day at time}. No newsletter unless you asked for the letter." + sign-off.
- `pieceOpen`: subject `{title} is open`; body: "{title} is open. Numbered, made once." + CTA button
  "See the piece" → `/pieces/<handle>` + "This was the one email you asked for." + sign-off.
Use the existing `brandHtml` shell; CTA as in `renderDropOpen`.

## 7 · Mock fixtures and tests

- `fixtures/commerce.json` + Sanity seed: add one piece in the open drop with its own future `opensAt`
  (fixture flag so tests can flip it to past).
- Unit tests: `effectiveOpensAt` (empty, earlier, later); edition state with piece date; cart guard refuses;
  notify form posts `pieceId`; drop pass skips later pieces and keeps their subscriptions; piece pass sends once,
  deletes, is idempotent via `logAlertOnce`, waits while Shopify is unpublished; both new email renderers.
- Fidelity: existing pages must still pass unchanged (`pnpm test:fidelity`). The new upcoming-piece state reuses
  the existing upcoming design, so no new reference is needed.

## Done when

- `pnpm -r typecheck`, `pnpm -r test`, `pnpm test:fidelity` green; Studio builds; schema deployed.
- Manual check on preview: set a piece in the open drop to open in 10 minutes → its page shows the countdown and
  notify form, add-to-bag is refused, the drop page shows it as upcoming; sign up → confirmation email; after
  the time passes and the product is published with stock in Shopify → one "is open" email within 5 minutes,
  the sign-up is gone from Sanity, the page shows size chips and the buy button.
- Update `docs/COMMERCE.md` section 4 (edition states), `docs/DECISIONS.md` (new entry) and `docs/ACCEPTANCE.md`.
