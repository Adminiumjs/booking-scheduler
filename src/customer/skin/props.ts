/**
 * THE GUEST PAGES' SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * Bookings' chrome and home page are cut into slots a look may draw: the
 * header, the footer, the home page's five sections, a service's card, a
 * review's card, and the help page's text. Each slot is given exactly the
 * props below and nothing else, so a skin sees what the page chooses to show
 * and never the studio's rows behind it. Studio (`studio.tsx`) is the built-in
 * drawing of each, from the same props.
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
 * The announcement (contract 1.1): one line of the owner's plain words and an
 * optional link the page checked, set in the desk's Settings › Skin, drawn by
 * the page on every screen but in a frame. On a rules screen a skin package's
 * drawing of it is not used: the page draws its own there.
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
 * A slot's own words come as `t`, each already in the guest's language.
 *
 * No prop is a bare number: the kit draws and compares words only. A count of
 * stars is its digit (`StarCount`, "5"), which a skin prints and compares
 * (`when: "item.stars=5"`); a bar's share is a figure ("50%"). Studio's own
 * drawing works its fills out from the counts it is given, so it draws as it
 * always did. A team member's tint is Studio's alone, left out of the
 * contract: no kit kind holds a colour, and a skin's CSS never takes one from
 * data.
 *
 * `public/skin-contract.json` is this list as data (the skin contract, frozen
 * per release in `skin-contracts/`); `contract.test.ts` holds the two together.
 */
import type { Figure, Image, Link as KitLink, Rich } from "@adminiumjs/skin-kit";

import type { Screen } from "../route.ts";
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

/** A whole number of stars, as its digit: "1" to "5" for a review, "0" for an average with no review yet. */
export type StarCount = "0" | "1" | "2" | "3" | "4" | "5";

/** One review as a card shows it. */
export interface ReviewItem {
  /** The guest's name as they chose to show it. */
  name: string;
  /** "1" to "5". */
  stars: StarCount;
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
  /** Where the card is drawn: the home page's three (`home`), or the reviews page's list (`list`, with the reply). */
  where: "home" | "list";
}

export interface SlotProps {
  /** One line of the studio's own words, and its link: a page of the studio's (a route id), or an `https:` or `mailto:` address. */
  announcement: {
    text: string;
    /** The link's words and its target, checked by the page (`theme.ts`); null when it has none. */
    link: { label: string; to: string } | null;
    t: Words<"label">;
  };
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
    /**
     * The page's own links: the studio's pages first (`page:<address>`: its live Landing pages, then the worn skin's
     * own), then help, the cancellation policy, privacy, terms, find a visit, packs.
     */
    links: Link[];
    /** The legal band's links, read-only: a footer may repeat them; the band is drawn after it all the same. */
    legal: Link[];
    /** The studio's own lines (Settings › Skin), plain words, at most four (1.1). */
    contact: string[];
    /** The studio's pages elsewhere (Settings › Skin): a network's name and its `https:` address, at most six (1.1). */
    social: { label: string; to: string }[];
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
      /**
       * The person's own colour, `#rrggbb`, held so the initials read at 4.5:1 in both themes (`brand.ts` `heldTint`):
       * Studio's avatar is drawn in it. Null for the accent (a tint that is no colour, or that nothing near holds).
       */
      tint: string | null;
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
    /** The average, one decimal ("4.8"). */
    average: Figure;
    /** The average to the nearest whole star ("5"), for a skin's row of stars; "0" before the first review. */
    rating: StarCount;
    ratingLabel: string;
    /** "From 128 reviews". */
    count: string;
    /** How many reviews gave each number of stars, five first, and that count's share of the largest, whole ("50%"). */
    bars: { stars: StarCount; count: Figure; share: Figure }[];
    items: ReviewItem[];
    all: Link;
    t: Words<"title">;
  };
  /** One review: on the home page or in the reviews page's list (`item.where`). */
  "review.card": { item: ReviewItem; t: Words<never> };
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

export const SLOT_IDS = ["announcement", "header", "footer", "home.hero", "home.services", "service.card", "home.team", "home.visit", "home.reviews", "review.card", "page.text"] as const satisfies readonly SlotId[];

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

/**
 * The hosts a header must keep, each group by one of its hosts, drawn and readable: a way round the pages, a way to
 * book, a way to sign in, and the theme switch. On a phone the menu (`menu`) carries the first three.
 */
export const REQUIRED_HOSTS: readonly (readonly HostId[])[] = [["nav", "menu"], ["book", "menu"], ["account", "menu"], ["theme"]];

/** The slots that draw on a rules screen; nothing else does there. */
export const RULES_SLOTS = ["header", "footer"] as const satisfies readonly SlotId[];

/**
 * The screens a skin may dress: the home page, the reviews, help and the studio's pages (`/pages/<address>`, kit 1.1).
 * Every other screen is a rules screen (only the header and the footer draw there), and so is any screen added later
 * until it is named here: the kit fails closed.
 */
export const FREE_SCREENS = ["home", "reviews", "help", "page"] as const satisfies readonly Screen[];

/**
 * Each slot's props as the skin contract names them (its `t` aside): `contract.test.ts` holds the contract to this
 * list, and the type below holds this list to `SlotProps`, so neither can gain or lose a prop alone. A team member's
 * `tint` is Studio's alone (no kit kind holds a colour).
 */
export const SLOT_PROPS = {
  announcement: ["text", "link"],
  header: ["brand"],
  footer: ["brand", "address", "hours", "email", "emailText", "links", "legal", "contact", "social"],
  "home.hero": ["name", "lead", "emphasis", "tagline", "address", "today"],
  "home.services": ["groups", "packs"],
  "service.card": ["item"],
  "home.team": ["people"],
  "home.visit": ["name", "address", "hours", "email", "emailText", "directions", "notes", "policy"],
  "home.reviews": ["average", "rating", "ratingLabel", "count", "bars", "items", "all"],
  "review.card": ["item"],
  "page.text": ["title", "intro", "body", "email", "emailText"],
} as const satisfies { [K in SlotId]: readonly Exclude<keyof SlotProps[K], "t">[] };

type Unlisted = { [K in SlotId]: Exclude<keyof SlotProps[K], "t" | (typeof SLOT_PROPS)[K][number]> }[SlotId];
/** Every prop of `SlotProps` is listed above: a new one fails to compile until the contract is told. */
export const ALL_PROPS_LISTED: [Unlisted] extends [never] ? true : never = true;

