/**
 * THE GUEST PAGES' SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * Bookings' chrome and home page are cut into slots a look may draw: the
 * header, the footer, the home page's five sections, a service's card, a
 * review's card, and the help page's text. Each slot is given exactly the
 * props below and nothing else, so a skin sees what the page chooses to show
 * and never the studio's rows behind it. Studio (`studio.tsx`) is the built-in
 * drawing of each, from the same props. The contract as data (C1) says the
 * same; until then these types are the list.
 *
 * What is never a slot, whatever the look:
 *   - the legal band, drawn after the footer on every page (`LegalBand`), and in
 *     a frame the frame's own foot (`FrameFoot`): the footer is given the band's
 *     links read-only (`legal`), so a skin may repeat them, never replace them;
 *   - the contract button ("Book and pay", "Buy and pay"), the totals and figures
 *     above it, and the model withdrawal form;
 *   - anything on a rules screen (booking, a visit, paying, finding a visit,
 *     signing in, the account, gift cards, packs, a review, the legal pages and
 *     "Cancel a contract"): only the header and the footer draw there;
 *   - anything in an embedded frame: the studio's own website has its own
 *     header and footer, so a frame draws the page's own structure, with no slot,
 *     in the tokens only (`slot.tsx`).
 *
 * Not yet a slot: the announcement. Bookings has no announcement to show
 * today; the slot comes with the owner's setting for it (the theme layer).
 *
 * Prop kinds, as the kit names them (`@adminiumjs/skin-kit`'s `Picture`,
 * `Figure`, `Link`, `Rich`):
 *   text    plain words, the page's or the studio's
 *   figure  words drawn in the app's mono face: a price, a length, a time, a count
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id of the page's (`routes.ts`: `book`, `book:<service>`)
 *   target  an address the app checked: `mailto:` or `https:`
 *   icon    one of the app's own icons (`parts.tsx`)
 *   rich    rich text: paragraphs and lists
 * A slot's own words come as `t`, each already in the guest's language. A
 * number below (`stars`, `rating`) is what Studio draws its stars from; C1
 * says how a skin reads it.
 */
import type { Figure, Image, Link as KitLink, Rich } from "@adminiumjs/skin-kit";

import type { RouteId } from "./routes.ts";

export type { Figure, Image, Rich };
export type Link = KitLink<RouteId>;

/** A slot's own words, each in the guest's language. */
type Words<K extends string> = { readonly [k in K]: string };

/** One service as a card shows it. */
export interface ServiceItem {
  name: string;
  /** Where its Book goes: `book:<service>`. */
  to: RouteId;
  /** Book's name for a screen reader ("Book Cut & Style"). */
  label: string;
  /** The studio's line about it; null when it has none. */
  blurb: string | null;
  /** How long it takes, in the guest's language ("60 min"). */
  duration: Figure;
  price: Figure;
  /** What is paid online, when anything is ("$50 deposit online"); null when it is paid at the studio. */
  online: string | null;
  /** Its category's icon. */
  icon: string;
}

/** One review as a card shows it. */
export interface ReviewItem {
  /** The guest's name as they chose to show it. */
  name: string;
  /** 1 to 5. */
  stars: number;
  /** The stars said for a screen reader ("5 out of 5 stars"). */
  starsLabel: string;
  /** What they wrote; null when only stars. */
  body: string | null;
  /** The service, and who did it ("Gel Manicure with Ivy"). */
  what: string;
  /** When, as a date in the guest's language. */
  when: Figure;
  /** The studio's answer, and whose it is ("Reply from Lumen Studio"); null when it has none. Drawn on the reviews page. */
  reply: { from: string; text: string } | null;
}

export interface SlotProps {
  header: {
    brand: { name: string; logo: Image; tagline: string | null };
    t: Words<never>;
  };
  footer: {
    brand: { name: string; logo: Image };
    /** The studio's address, a line each. */
    address: string[];
    /** The week's hours, days with the same hours side by side ("Tue–Fri"); `time` null on a closed day. */
    hours: { day: string; time: Figure | null }[];
    /** The studio's e-mail, as a `mailto:` target; null when it has none. */
    email: string | null;
    /** What the e-mail link says (the address itself). */
    emailText: string;
    /** The page's own links: help, the cancellation policy, privacy, terms, find a visit, packs. */
    links: Link[];
    /** The legal band's links, read-only: a footer may repeat them; the band is drawn after it all the same. */
    legal: Link[];
    t: Words<"hours" | "contact" | "closed" | "nav">;
  };
  "home.hero": {
    /** The studio's name as written. */
    name: string;
    /**
     * The same name in two parts, for a look that sets one word apart (in italics): `lead` then `emphasis`. The last
     * word is the emphasis; a name of one word has none (`lead` is the whole name).
     */
    lead: string;
    emphasis: string | null;
    tagline: string | null;
    /** The street and the city, one line. */
    address: string;
    /** Today's hours, or "Closed today". */
    today: string;
    t: Words<"book" | "services">;
  };
  "home.services": {
    /** The services by category, in the studio's order; a category with no service is left out. */
    groups: { name: string; icon: string; items: ServiceItem[] }[];
    /** The packs page, while the studio sells packs. */
    packs: Link | null;
    t: Words<"title" | "sub">;
  };
  "service.card": { item: ServiceItem; t: Words<"book"> };
  "home.team": {
    people: {
      name: string;
      role: string;
      /** The services they do ("Cut & Style · Root Color"). */
      does: string;
      initials: string;
      /** The person's own colour, `#rrggbb`: Studio's avatar is drawn in it. */
      tint: string;
    }[];
    t: Words<"title">;
  };
  "home.visit": {
    name: string;
    address: string[];
    /** The week, in order; `today` marks today's row. */
    hours: { day: string; time: Figure | null; today: boolean }[];
    /** The studio's e-mail, as a `mailto:` target; null when it has none. */
    email: string | null;
    emailText: string;
    /** A map search for the address (`https:`). */
    directions: string;
    /** "Good to know": the free-cancel window, the notice, a deposit line, each with its icon. */
    notes: { icon: string; text: string }[];
    policy: Link;
    t: Words<"title" | "hours" | "today" | "closed" | "directions" | "goodToKnow">;
  };
  "home.reviews": {
    /** The average, one decimal ("4.8"), and the same as a number for the stars. */
    average: Figure;
    rating: number;
    ratingLabel: string;
    /** "From 128 reviews". */
    count: string;
    /** How many reviews gave each number of stars, five first, and that count's share of the largest (0 to 1). */
    bars: { stars: number; count: Figure; share: number }[];
    items: ReviewItem[];
    all: Link;
    t: Words<"title">;
  };
  /** One review: on the home page (`home`) or in the reviews page's list (`list`, with the studio's reply). */
  "review.card": { item: ReviewItem; where: "home" | "list"; t: Words<never> };
  "page.text": {
    title: string;
    intro: string | null;
    /** The page's text: each part a heading paragraph (`heading: true`) and its paragraph. */
    body: Rich;
    /** The studio's e-mail for questions, as a `mailto:` target; null when it has none. */
    email: string | null;
    emailText: string;
    t: Words<"questions">;
  };
}

export type SlotId = keyof SlotProps;

export const SLOT_IDS = ["header", "footer", "home.hero", "home.services", "service.card", "home.team", "home.visit", "home.reviews", "review.card", "page.text"] as const satisfies readonly SlotId[];

/** Slots a list in another slot may draw for each element (`@service.card`, `@review.card`). */
export const REUSABLE: readonly SlotId[] = ["service.card", "review.card"];

/**
 * The page's own controls a slot may place but never change: each is drawn by the app (`hosts.tsx`), with its
 * behaviour, its words and its accessibility.
 */
export const HOST_IDS = ["nav", "theme", "account", "book", "menu"] as const;
export type HostId = (typeof HOST_IDS)[number];

/** Which hosts each slot may place. */
export const SLOT_HOSTS: Partial<Record<SlotId, readonly HostId[]>> = {
  header: ["nav", "theme", "account", "book", "menu"],
};

/** The slots that draw on a rules screen; nothing else does there. */
export const RULES_SLOTS = ["header", "footer"] as const satisfies readonly SlotId[];
