/** Reviewed cookie and storage descriptions. Unknown names are never guessed. */

export type CookieCategory = 'necessary' | 'analytics' | 'marketing';

export type CookieRegistryEntry = {
  match: string | RegExp;
  provider: string;
  purpose: string;
  category: CookieCategory;
  duration?: string;
  domain?: string;
  previewOnly?: boolean;
  firstParty?: boolean;
};

export const cookieRegistry: CookieRegistryEntry[] = [
  {
    match: 'ns_consent',
    provider: 'NEVMA Style',
    purpose: 'Remembers your cookie choice.',
    category: 'necessary',
    duration: '6 months',
    firstParty: true,
  },
  {
    match: 'ns_cart',
    provider: 'NEVMA Style',
    purpose: 'Keeps your bag.',
    category: 'necessary',
    duration: '14 days',
    firstParty: true,
  },
  {
    match: 'ns_session',
    provider: 'NEVMA Style',
    purpose: 'Keeps you signed in.',
    category: 'necessary',
    duration: '30 days',
    firstParty: true,
  },
  {
    match: 'ns_auth',
    provider: 'NEVMA Style',
    purpose: 'Protects the sign-in step.',
    category: 'necessary',
    duration: '10 minutes',
    firstParty: true,
  },
  {
    match: 'ns_create',
    provider: 'NEVMA Style',
    purpose: 'Holds the account-creation step.',
    category: 'necessary',
    duration: '10 minutes',
    firstParty: true,
  },
  {
    match: 'ns_flash',
    provider: 'NEVMA Style',
    purpose: 'Shows a one-time message after a form.',
    category: 'necessary',
    duration: '5 minutes',
    firstParty: true,
  },
  {
    match: 'ns_remind_off',
    provider: 'NEVMA Style',
    purpose: 'Remembers that you closed a reminder.',
    category: 'necessary',
    duration: 'Session',
    firstParty: true,
  },
  {
    match: 'ns_wishlist',
    provider: 'NEVMA Style',
    purpose: 'Keeps the wishlist for signed-out visitors.',
    category: 'necessary',
    duration: '1 year',
    firstParty: true,
  },
  {
    match: '_ga',
    provider: 'Google Analytics',
    purpose: 'Distinguishes visitors.',
    category: 'analytics',
    duration: '2 years',
  },
  {
    match: /^_ga_[A-Z0-9]+$/,
    provider: 'Google Analytics',
    purpose: 'Keeps analytics session state.',
    category: 'analytics',
    duration: '2 years',
  },
  {
    match: 'cf_clearance',
    provider: 'Cloudflare',
    purpose: 'Remembers that a security check was passed.',
    category: 'necessary',
  },
  {
    match: '__cf_bm',
    provider: 'Cloudflare',
    purpose: 'Supports bot protection.',
    category: 'necessary',
    duration: '30 minutes',
  },
  {
    match: /^cf_chl_/,
    provider: 'Cloudflare',
    purpose: 'Runs a security challenge.',
    category: 'necessary',
    duration: 'Session',
  },
  {
    match: 'cart',
    provider: 'Shopify',
    purpose: 'Contains information related to the bag.',
    category: 'necessary',
    duration: '91 days',
  },
  {
    match: 'cart_currency',
    provider: 'Shopify',
    purpose: 'Starts a new empty bag in the same currency after checkout.',
    category: 'necessary',
    duration: '91 days',
  },
  {
    match: 'secure_customer_sig',
    provider: 'Shopify',
    purpose: 'Keeps a customer signed in at checkout.',
    category: 'necessary',
    duration: '1 year',
  },
  {
    match: '_tracking_consent',
    provider: 'Shopify',
    purpose: 'Stores tracking consent for checkout.',
    category: 'necessary',
    duration: '1 year',
  },
  {
    match: '_shopify_y',
    provider: 'Shopify',
    purpose: 'Supports Shopify Analytics.',
    category: 'analytics',
    duration: '1 year',
  },
  {
    match: '_shopify_s',
    provider: 'Shopify',
    purpose: 'Identifies a Shopify analytics session.',
    category: 'analytics',
    duration: '30 minutes',
  },
  {
    match: '_shopify_essential',
    provider: 'Shopify',
    purpose: 'Essential store session, checkout and anti-tampering data.',
    category: 'necessary',
    duration: '1 year',
  },
  {
    match: '_shopify_analytics',
    provider: 'Shopify',
    purpose: 'Analytics data for the storefront or checkout.',
    category: 'analytics',
    duration: '1 year',
  },
  {
    match: '_shopify_marketing',
    provider: 'Shopify',
    purpose: 'Marketing data for the storefront or checkout.',
    category: 'marketing',
    duration: '1 year',
  },
  {
    match: '_shopify_cmp',
    provider: 'Shopify',
    purpose: 'Stores the visitor consent preferences for the store.',
    category: 'necessary',
    duration: '1 year',
  },
  {
    match: '_shopify_clearance',
    provider: 'Shopify',
    purpose: 'Remembers that a security check was passed.',
    category: 'necessary',
    duration: '15 minutes',
  },
  {
    match: '_shopify_test',
    provider: 'Shopify',
    purpose: 'Checks that the browser can store cookies.',
    category: 'necessary',
    duration: '1 minute',
  },
  {
    match: /^_shopify_/,
    provider: 'Shopify',
    purpose: 'Shopify checkout or account cookie.',
    category: 'analytics',
  },
  {
    match: 'keep_alive',
    provider: 'Shopify',
    purpose: 'Keeps a checkout session active.',
    category: 'necessary',
    duration: '30 minutes',
  },
  {
    match: /^checkout_session_token/,
    provider: 'Shopify',
    purpose: 'Identifies the checkout session.',
    category: 'necessary',
    duration: 'Session',
  },
  {
    match: 'localization',
    provider: 'Shopify',
    purpose: 'Localizes the bag to the correct country.',
    category: 'necessary',
    duration: '1 year',
  },
  {
    match: 'discount_code',
    provider: 'Shopify',
    purpose: 'Keeps a discount code for the next checkout.',
    category: 'necessary',
    duration: 'Session',
  },
  {
    match: '__Host-Http-shop_binding',
    provider: 'Shopify',
    purpose: 'Binds a Login with Shop handoff to the browser session.',
    category: 'necessary',
    duration: '3 hours',
  },
  {
    match: '_cmp_a',
    provider: 'Shopify',
    purpose: 'Stores Shopify consent-management choices.',
    category: 'necessary',
    duration: '1 day',
  },
  {
    match: '_vercel_jwt',
    provider: 'Vercel',
    purpose: 'Lets a signed-in viewer open a protected preview.',
    category: 'necessary',
    previewOnly: true,
  },
];
