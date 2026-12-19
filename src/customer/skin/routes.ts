/**
 * THE ROUTE IDS A SLOT MAY LINK TO, and the page's address for each.
 *
 * A slot never holds an address: it holds a route id (`book`, `packs`,
 * `book:<service>`), and the page turns it into its own address here, so a
 * skin can link only where the page lets it, and a link follows the page's own
 * router (and a frame's rules) like every other link. The legal pages are
 * routes too, for the footer's read-only copy of the band.
 */
import { PAGE_ADDRESS, pagePath, pathOf, type Screen } from "../route.ts";

/** Each fixed route id and the screen it opens. */
export const FIXED: Readonly<Record<string, Screen>> = {
  home: "home",
  book: "book",
  reviews: "reviews",
  "gift-cards": "giftCards",
  packs: "packs",
  find: "find",
  "sign-in": "signIn",
  account: "account",
  help: "help",
  policy: "policy",
  privacy: "privacy",
  terms: "terms",
  "legal-notice": "legalNotice",
  withdrawal: "withdrawal",
  withdraw: "withdraw",
  cancel: "cancel",
  plans: "plans",
  membership: "membership",
};

export const FIXED_ROUTES = Object.keys(FIXED) as readonly string[];

export type FixedRoute = keyof typeof FIXED;
/** A fixed route, one service's booking (`book:<service id>`), or one of the studio's pages (`page:<address>`). */
export type RouteId = FixedRoute | `book:${string}` | `page:${string}`;

/** A service's booking route. */
export const bookRoute = (service: string): RouteId => `book:${service}`;

/** One of the studio's pages' route id (the kit's `page:<address>`): a Landing page, or the worn skin's own. */
export const pageRoute = (address: string): RouteId => `page:${address}`;

/** The page's own path for a route id (`/book?service=cut`, `/pages/our-story`), or null for one it doesn't know. */
export function pathOfRoute(to: string): string | null {
  const fixed = FIXED[to];
  if (fixed !== undefined) return pathOf(fixed);
  const page = /^page:(.+)$/.exec(to)?.[1];
  if (page !== undefined) return PAGE_ADDRESS.test(page) ? pagePath(page) : null;
  const service = /^book:([A-Za-z0-9_-]{1,64})$/.exec(to)?.[1];
  return service === undefined ? null : `/book?service=${encodeURIComponent(service)}`;
}
