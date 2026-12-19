/**
 * The customer's addresses (plan §5, as r3 rules them). A private link's code
 * rides the fragment and is cleared as soon as it is read (cT8), so it reaches
 * no log, no referrer and no history entry.
 */

export type Screen =
  | "home"
  | "book"
  | "booking"
  | "paid"
  | "find"
  | "signIn"
  | "account"
  | "reviews"
  | "review"
  | "giftCards"
  | "packs"
  | "help"
  | "policy"
  | "privacy"
  | "terms"
  | "legalNotice"
  | "withdrawal"
  | "withdraw"
  | "cancel"
  | "expired"
  | "plans"
  | "membership"
  | "page"
  | "gate"
  | "notFound";

export interface Route {
  screen: Screen;
  query: URLSearchParams;
  /** One of the studio's pages (`/pages/<address>`): its address. */
  address?: string;
}

/** A page's address after `/pages/`: the Landing pages' slug rule, lower-case letters, digits and dashes. */
export const PAGE_ADDRESS = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

/** The skin contract's page prefix (`pages.prefix`), without its slashes. */
const PAGES = "pages";

/** One of the studio's pages, by its address. */
export const pagePath = (address: string): string => `/${PAGES}/${encodeURIComponent(address)}`;

const PATHS: Record<string, Screen> = {
  "/": "home",
  "/book": "book",
  "/b": "booking",
  "/paid": "paid",
  "/find": "find",
  "/sign-in": "signIn",
  // Adminium's sign-in link (`<surface>/c#<token>`): the sign-in, which opens the link from the fragment.
  "/c": "signIn",
  "/account": "account",
  "/reviews": "reviews",
  "/review": "review",
  "/gift-cards": "giftCards",
  "/packs": "packs",
  "/help": "help",
  "/policy": "policy",
  "/privacy": "privacy",
  "/terms": "terms",
  // The legal notice, the withdrawal information, "Cancel a contract" and the cancel page (§ 312k BGB). Never framed.
  "/legal-notice": "legalNotice",
  "/withdrawal": "withdrawal",
  "/withdraw": "withdraw",
  "/cancel": "cancel",
  "/expired": "expired",
  // The membership plans on sale and joining one (`?join=<plan>`), and a member's own membership: where they come back
  // to from the payment service's page. Shown only while the studio sells memberships.
  "/plans": "plans",
  "/membership": "membership",
};

/**
 * Every screen the page's router draws (`Root.tsx`): each path's, a page of the studio's (`/pages/<address>`), the
 * customer surface's gate in place of a screen the visitor may not see (`gate.ts`), then the one no path names. The skin contract's screens are held to this list (`skin/contract.test.ts`), not to the
 * manifest's routes.
 */
export const SCREENS: readonly Screen[] = [...new Set(Object.values(PATHS)), "page", "gate", "notFound"];

export const pathOf = (screen: Screen): string => Object.entries(PATHS).find(([, s]) => s === screen)?.[0] ?? "/";

/** The pages every customer surface keeps open, a closed one too: the legal pages and "Cancel a contract". */
export const LEGAL_SCREENS: readonly Screen[] = ["legalNotice", "withdrawal", "withdraw", "cancel", "privacy", "terms", "policy"];

/**
 * The screens a frame may show (cQ7). `/b` and everything with a person's details never are. The plans are, but never
 * joining one: Join opens in a new tab, where the person signs in.
 */
export const FRAMED_SCREENS: readonly Screen[] = ["home", "book", "reviews", "plans"];
/** The same, as the manifest declares them. */
export const FRAMED_PATHS = ["/", "/book", "/reviews", "/plans"] as const;

/** The side's own address on this host: `/apps/bookings/customer`, a database's mount, or nothing on a domain of its own. */
export function mountOf(pathname: string): string {
  const parts = pathname.split("/").filter((p) => p !== "");
  if (parts[0] !== "apps") return "";
  const at = parts.indexOf("customer");
  return at === -1 ? "" : `/${parts.slice(0, at + 1).join("/")}`;
}

export function routeOf(pathname: string, search: string, base: string): Route {
  const inner = pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  const clean = inner.replace(/\/+$/, "") || "/";
  const query = new URLSearchParams(search);
  // `/pages/<address>`: one of the studio's pages (a Landing page, or the worn skin's own). The router reads the
  // address from the path itself; a bad address is no page.
  const page = new RegExp(`^/${PAGES}/([^/]+)$`).exec(clean);
  if (page !== null) {
    let address = "";
    try {
      address = decodeURIComponent(page[1]!);
    } catch {
      // not an address
    }
    return PAGE_ADDRESS.test(address) ? { screen: "page", query, address } : { screen: "notFound", query };
  }
  return { screen: PATHS[clean] ?? "notFound", query };
}

/** A link's code from the fragment: letters, digits, `-` and `_`, and nothing after it but known words. */
export function tokenOf(hash: string, max = 1600): string | null {
  const [token = ""] = hash.replace(/^#/, "").split("&");
  return token.length >= 8 && token.length <= max && /^[A-Za-z0-9_.-]+$/.test(token) ? token : null;
}

/** The star a review mail's link was pressed on (`#<token>&star=4`), or 0. */
export function starOf(hash: string): number {
  const found = /(?:^#?|&)star=([1-5])(?:&|$)/.exec(hash);
  return found === null ? 0 : Number(found[1]);
}
