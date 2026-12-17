/**
 * THE NAMES THE GUEST PAGES KEEP THINGS UNDER IN THE BROWSER, ONE SET PER INSTALL.
 *
 * Adminium serves one install of Bookings per database. A studio on a domain
 * of its own has an origin of its own, so what its pages keep is its own. But
 * every install is also served on the dashboard's host, at
 * `/apps/bookings/<name>/customer/`: two studios opened there share one origin,
 * and with fixed names they shared one theme, one language, one booking on its
 * way back from the pay page and one signed-in session. There, every name
 * carries the install's `<name>` (`lumen.booking@<name>`).
 *
 * The bare mount (`/apps/bookings/customer/`), a mapped domain and the demo keep
 * the names they always had, so a guest's session there survives this change
 * with nothing moved.
 */

/** Every name, as the bare mount and a mapped domain use it. */
export const KEYS = {
  theme: "lumen-theme",
  locale: "bookings-locale",
  /** The booking this tab made or opened, for the way back from the pay page. */
  booking: "lumen.booking",
  /** The gift card or pack on its way through the pay page. */
  purchase: "lumen.purchase",
  /** The membership sign-up or change on its way through the payment service's page, for the way back. */
  membership: "lumen.membership",
  /** When a mailbox was last proved. */
  provedAt: "lumen.proved-at",
  /** One per purpose: `lumen.session.<purpose>`, the guest's session. */
  sessionPrefix: "lumen.session.",
} as const;

export type KeyName = keyof typeof KEYS;

/**
 * The install a page is served for: the `<name>` of
 * `/apps/<app>/<name>/customer/…`, or null on the bare mount (`base`), a domain
 * of the studio's own, the demo or the desk.
 */
export function instanceOf(pathname: string, base: string): string | null {
  const m = /^\/apps\/[^/]+\/([^/]+)\/customer(?:\/|$)/.exec(pathname);
  if (m === null || m[1] === "customer" || m[1] === "staff") return null;
  const mount = base.endsWith("/") ? base : `${base}/`;
  if (mount !== "/" && pathname.startsWith(mount)) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return m[1]!;
  }
}

function here(): string | null {
  if (typeof window === "undefined" || typeof window.location === "undefined") return null;
  return instanceOf(window.location.pathname, import.meta.env.BASE_URL ?? "/");
}

/** A name as this page keeps it: with `@<name>` when the page is served for one install on a shared host. */
export function browserKey(name: string): string {
  const instance = here();
  return instance === null ? name : `${name}@${instance}`;
}

/** One of `KEYS`, as this page keeps it. */
export const keyOf = (name: Exclude<KeyName, "sessionPrefix">): string => browserKey(KEYS[name]);

/** The guest's session for a purpose, as this page keeps it. */
export const sessionKeyOf = (purpose: string): string => browserKey(`${KEYS.sessionPrefix}${purpose}`);
