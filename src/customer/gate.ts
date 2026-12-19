/**
 * THE CUSTOMER SURFACE'S GATE (Adminium 0.3.83+, plan 84 F4).
 *
 * One install of Bookings can serve several customer surfaces: the studio's
 * open pages, a members' page, a page for invited customers only. They share
 * the one guest side; `surface-config.json` says which surface the page was
 * served for (`surface`), and Adminium holds its audience on every request.
 * The page only has to draw the right screen:
 *
 *   - closed (the owner switched the surface off, or its key was taken back):
 *     "these booking pages are closed", with the legal band;
 *   - sign in (a surface for signed-in customers, or for those the studio
 *     invited): the page's own sign-in, with a word of why;
 *   - not invited (signed in, but not on the surface's list): "ask the studio",
 *     its e-mail, and a way to sign in with another address.
 *
 * Whatever the gate, the legal pages and "Cancel a contract" open as they
 * always do (`OPEN_PAST_GATE`): the manifest keeps the settings (with the
 * 0.2.2 texts) and the withdrawals' create `everySurface`, and Adminium's own
 * legal read is open on every surface. A sign-in link (or its code) for
 * another surface, used on this one, is refused having spent nothing
 * (`409 SURFACE_ELSEWHERE`) with that surface's address: the page goes
 * there, to the same link (`leaveForHome`).
 */
import type { Screen } from "./route.ts";

/** Why Adminium keeps the guest pages from this visitor, as its public API refuses. */
export type Gate = "sign-in" | "not-member" | "closed";

/** The customer surface the page was served for, as `surface-config.json` names it. */
export interface ServedSurface {
  /** Stable: `main` is the studio's own surface. */
  id: string;
  /** The owner's name for it; null for `main`. */
  name: string | null;
  audience: "open" | "signed-in" | "group";
  /** False while the owner has it switched off: only what every surface keeps open answers. */
  open: boolean;
  /** The host its mail links name, or null. */
  primary: string | null;
}

/** A surface id as Adminium writes one (`main`, `members`). */
const SURFACE_ID = /^[a-z][a-z0-9-]{0,31}$/;
const AUDIENCES: readonly ServedSurface["audience"][] = ["open", "signed-in", "group"];

/**
 * The config's `surface` entry, checked, or null for none or one the page cannot read (it is then drawn as it always
 * was: one surface, open to all). Its name and host are the owner's, so only text is taken.
 */
export function surfaceOf(value: unknown): ServedSurface | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, name, audience, open, primary } = value as Record<string, unknown>;
  if (typeof id !== "string" || !SURFACE_ID.test(id) || typeof open !== "boolean") return null;
  if (typeof audience !== "string" || !(AUDIENCES as readonly string[]).includes(audience)) return null;
  const words = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  return { id, name: words(name), audience: audience as ServedSurface["audience"], open, primary: words(primary) };
}

/** The public API's refusals for a customer surface's own reason, and the gate each draws. */
export const SURFACE_REFUSALS: Readonly<Record<string, Gate>> = {
  SURFACE_SIGN_IN_REQUIRED: "sign-in",
  SURFACE_NOT_MEMBER: "not-member",
  SURFACE_CLOSED: "closed",
};

/** What the page hears of its surface from Adminium's answers. */
export interface SurfaceEars {
  /** A request refused for the surface's own reason. */
  refused(gate: Gate): void;
  /** A sign-in link (or its code) for another surface, refused here having spent nothing: that surface's address. */
  elsewhere(home: string): void;
}

function addressOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/**
 * The page's fetch, listening for what Adminium says of the surface: a refusal for the surface's own reason, read from
 * the answer itself (so it is heard whatever the client makes of a code it does not know), and the address a sign-in
 * link for another surface is refused with. The answer goes on to the client untouched.
 */
export function listenForSurface(base: typeof fetch | undefined, ears: SurfaceEars): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    // The page's own fetch, asked for at the moment of sending (a test may stand in for it).
    const res = await (base ?? globalThis.fetch)(input, init);
    try {
      if (res.status !== 401 && res.status !== 403 && res.status !== 409) return res;
      const copy = typeof res.clone === "function" ? res.clone() : null;
      if (copy === null) return res;
      const body = (await copy.json()) as { error?: { code?: unknown; params?: { home?: unknown } } } | null;
      const code = body?.error?.code;
      if (res.status === 409) {
        const home = body?.error?.params?.home;
        if (code === "SURFACE_ELSEWHERE" && typeof home === "string" && home !== "" && /\/public\/claim\/link\/verify(?:[?#]|$)/.test(addressOf(input))) ears.elsewhere(home);
        return res;
      }
      const gate = typeof code === "string" && Object.hasOwn(SURFACE_REFUSALS, code) ? SURFACE_REFUSALS[code] : undefined;
      if (gate !== undefined) ears.refused(gate);
    } catch {
      // not an answer the page can read: the client says what it was
    }
    return res;
  }) as typeof fetch;
}

/**
 * The screens a gated page still draws: the legal pages, "Cancel a contract" and the cancel page on every surface, a closed one too;
 * and where the visitor may yet sign in, the sign-in itself (a sign-in link lands there, `/c#<token>`).
 */
export const OPEN_PAST_GATE: Readonly<Record<Gate, readonly Screen[]>> = {
  closed: ["legalNotice", "privacy", "terms", "policy", "withdrawal", "withdraw", "cancel"],
  "sign-in": ["legalNotice", "privacy", "terms", "policy", "withdrawal", "withdraw", "cancel", "signIn"],
  "not-member": ["legalNotice", "privacy", "terms", "policy", "withdrawal", "withdraw", "cancel", "signIn"],
};

/** The screen the page draws: the one the address names, or the gate while the visitor may not see it. */
export function drawnScreen(screen: Screen, gate: Gate | null): Screen {
  return gate === null || OPEN_PAST_GATE[gate].includes(screen) ? screen : "gate";
}

/** The page's way to another surface's address: the browser's own navigation (a test stands in for it). */
export const leaving = {
  to: (url: string): void => window.location.assign(url),
};

/**
 * Go to another customer surface's address (`home`, as Adminium refused a sign-in link or its code with it, having
 * spent nothing), with `path` after it (`c#<token>`, where the same link opens; `sign-in`, where the same code is
 * typed): true when the page is leaving. An address the page cannot read, or the very place it already is, is stayed
 * on. The address is Adminium's own answer, never one typed or read from the page's address.
 */
export function leaveForHome(home: string | null | undefined, path = "", here: Pick<Location, "origin" | "pathname"> = window.location): boolean {
  if (typeof home !== "string" || home === "") return false;
  let url: URL;
  try {
    url = new URL(home);
  } catch {
    return false;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username !== "" || url.password !== "") return false;
  const base = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  if (url.origin === here.origin && `${here.pathname}/`.startsWith(base)) return false;
  leaving.to(`${url.origin}${base}${path}`);
  return true;
}
