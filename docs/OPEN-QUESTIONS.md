# Open questions

| # | Question | For | Default in the kit |
|---|---|---|---|
| Q1 | ~~Phase 1 header~~ Resolved 11 Nov: one December launch with the shop live. | — | — |
| Q2 | Does Shopify's hosted login accept `login_hint` so the shopper is not asked for the email twice? | Test store | Use it; fall back to plain redirect |
| Q3 | Edition numbers per order line: order metafield filled at packing (proposed) or another method? | NEVMA ops | Metafield `nevma.numbers` |
| Q4 | Viva test order (now needed in November, before the launch build is finished): Viva selectable in a headless storefront's checkout; Shopify 2 % third-party fee; extra Viva website fee; what Viva lets us brand; which methods show in the UK; what happens if the last piece sells while a shopper is on Viva's page. | User + Viva | Assumed yes |
| Q5 | One per customer inside checkout: accept "cart only + cancel extras", or add a limit app? | NEVMA | Cart only |
| Q6 | Who sends the NEVMA Style letter (Shopify Email or Resend)? Decides where the "letter" preference lives. | NEVMA | Shopify email marketing consent |
| Q7 | Duties: DDP or DAP outside the UK (copy on Bag, Shipping). | NEVMA | Placeholder kept |
| Q8 | Real content: photos (worn/on model, STYLE 002 pieces, workshop), fabric and print facts, size charts, workshops, studio address, client-care email, company details, legal texts (lawyer). All `[bracketed]` text. | NEVMA | Placeholders |
| Q9 | Dark one-colour logo for the header (now set in type). | NEVMA | Type wordmark |
| Q10 | ~~Domain~~ Resolved 22 Dec: public shop domain is `style.nevma.co.uk`. Email sender is `style@nevma.co.uk`. | NEVMA | — |
| Q11 | Should "Pieces released at Moments" stay a preference (needs a list of Moments pieces) in v1? | NEVMA | Stored, no sends yet |
| Q12 | Returned pieces "back in the edition" label on the piece page — needs a flag per product (Shopify tag `returned`)? Not designed yet. | User | Not built |
| Q13 | Launch day in December and the dates NEVMA must deliver: live Shopify store + products + stock, Viva live account, real photos, legal texts. The old plan had the store by 18 Dec and Viva live by 15 Jan; both now have to move before launch. | NEVMA | To agree |
| Q14 | Sanity Connect is installed by the store owner (NEVMA) and authorised against the Style Sanity project; who does it and when (needs the live store). | NEVMA + you | With the live store |
| Q15 | VAT and duties wording for a UK company selling in EUR (Shipping page, Bag note, Terms). | NEVMA + accountant | Placeholder: “Prices are in euros and include VAT [confirm VAT wording with NEVMA's accountant].” |
| Q16 | Privacy policy: confirm the preorder paragraph (name, email, phone, piece, size; purpose: tell you when available; retention 6–12 months; remove by reply / client care). | NEVMA + lawyer | Draft added under legal/privacy when content is edited; flagged here |
| Q17 | Preorder early-access window (`PREORDER_EARLY_ACCESS_MINUTES`) before drop open when stock is already published — build signed `ea` links? | NEVMA | Not built (TODO); default 0 |
