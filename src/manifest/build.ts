/**
 * `manifest.json`, assembled from the modules beside this file. The file is
 * checked in; `npm run manifest` writes it and the drift test holds the two
 * together.
 */
import { POINTS_TO_CHECK } from "../legal/points-to-check.ts";
import { ADD_ONS } from "./add-ons.ts";
import { AUTOMATIONS } from "./automations.ts";
import { BOOKS } from "./books.ts";
import { emailTemplates } from "./emails.ts";
import { MEMBERSHIPS } from "./memberships.ts";
import { TEXT_REPLIES, textTemplates } from "./texts.ts";
import { OUTBOX } from "./outbox.ts";
import { NAV_GROUPS, pages } from "./pages.ts";
import { PAYMENTS } from "./payments.ts";
import { PEOPLE } from "./people.ts";
import { PUBLIC_ACCESS, PUBLIC_KEYS } from "./public.ts";
import { ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";

/** The manifest alone carries an app's version (`package.json`'s is never read). Releases move only the patch. */
export const VERSION = "0.2.22";

/**
 * The engine release that keeps the state the desk saw through a table's before hook, so a booking may carry the
 * version of the legal texts it was made under (`legalVersion`) and keep its undo moves and "moved on since" checks;
 * its public client names a moved version (`LEGAL_VERSION_MOVED`), and its skin kit keeps the contract button in the
 * tab order and the page's own face on a rules screen. 0.3.86 keeps the studio's legal texts per install (`legal`,
 * Studio › Legal texts), stamps the version a sale was made under, prints it in the confirmations, keeps the legal
 * lines in an edited e-mail (`mustCarry`) and holds a cancellation's receipt past its daily cap (`dailyCap`). Earlier
 * floors: 0.3.83 opens a public entry on every customer surface (`everySurface`), so the legal pages and "Cancel a
 * contract" need no sign-in on a closed or members' surface; 0.3.76 sends texts. 0.3.91 is the floor the plan's
 * apps share: its legal kit words "How your contract is made" (`contractSteps`, from 0.3.88) as the pages draw it,
 * and its server offers a staff row only to who holds its `requires` (from 0.3.89; the Settings row). 0.3.93 is the
 * floor of skin contract 1.2: its skin kit (kit 1.2) reads a page title's heading level and a derived share per theme,
 * and serves the skin entry's `set: "server"` that Settings › Skin names. 0.3.96's skin kit (kit 1.3) reads the
 * contract's 1.3 minor, and on a server with sites serves the studio's Landing pages in the site page format to a page
 * that asks for it (`?pages=2`); an older one refuses a kit 1.3 contract. 0.3.98 counts visits where the owner
 * turns it on: a look at one service (`counted`), each screen the customer side names (`pageSeen`), and the visit
 * banner and "Visit counting" link its skin kit draws; an older one refuses `counted`. 0.3.99 reads the words people
 * changed in Adminium for this app over its own (the config's `translations: { v, base }` and
 * `_words/<part>/<tag>.json`), offers the server's own languages on both sides (the config's `languages`), and serves
 * the legal kit's words written there in a language the kit does not ship (`_words/legal`, read through the kit's
 * `kitSetIn`). 0.4.0-rc.5 sends reviews out as the studio's settings say (the review word's `publish`: check each
 * first, publish at once and hold flagged ones, or publish at once; the site switch binds the public read and Publish),
 * keeps the filter's reasons for the Reviews screen, lets an Admin delete a review for good, and reads a form field's
 * help in each language and a field shown on a condition (the "told them" tick on the dashboard's booking form).
 * 0.4.0-rc.7 asks to allow public access when the app's page is connected (an updated studio whose Forms & surveys
 * was already there for another app, so the guests can read its published reviews). 0.4.0-rc.8 answers the Reviews
 * screen's held reasons and Delete for the reviews table by its real name, and 0.4.0-rc.9 to a staff account that
 * opens only the app's own screens (the front desk reads why a review waits). 0.4.0-rc.10 makes a walk-in booked on
 * the dashboard's own form a customer from the new address typed and links the booking (the entry's `identity.staff`),
 * so their review request reaches them, and 0.4.0-rc.11 answers that save with the booking itself for a desk whose
 * reach some rows limit. 0.4.0-rc.14 sells memberships (`memberships`, from 0.4.0-rc.13): it mirrors each membership and
 * its periods into the studio's tables, pays a period through the app's own payable, opens a members-only service to
 * the members whose plan covers it (a public entry's `holds`), lets the front desk manage members
 * (`memberships:@:manage`), and gives its public client the members' calls with a preview of a change
 * (`POST /public/memberships/preview`); it also keeps a person in an Offers group only while a membership holds them
 * (the member price) and runs a ledger of up to 24 actions, as Offers' now is. 0.4.0-rc.15 gives that group back and
 * posts the new one when the member moves to a plan with another group while their membership counts (a posting's
 * `onChange: "repost"`). 0.4.17 serves an add-on's own doors for a signed-in customer (Offers & gift cards' points, their
 * rewards and what the customer does with them), rows an add-on is handed for its points, and lets a booking with
 * nothing of a switched-off add-on through (`add-on-off`). 0.4.18 writes down a cancel that comes while the payment is
 * still being recorded: 0.4.17 forgot its refund, and marked nothing. 0.4.25 holds a sum of rows to what it may come to
 * (a rollup's `cap`), so that refunds of a payment never come to more than was taken; it also knows every word the
 * takings in the books use (`books.ts`; 0.4.23 was the first with all of them). 0.4.30 names
 * money typed in later with a day from before the books began; the sums are right without it, so it is no floor. 0.4.33
 * lets each visit go to the books at its own tax rate (`ownRate`). 0.4.34 writes a member's payment down after the
 * studio changed its currency; before, the money was taken and never recorded.
 */
export const MIN_ADMINIUM = "0.4.34";

/**
 * The skin contract the customer side speaks (`public/skin-contract.json`, served beside its `index.html`): a studio's
 * own skin package written for it is served to this install's pages. Adminium reads it from 0.3.82.
 */
export const SKIN_CONTRACT = "1.5";

/**
 * The studio's legal texts, kept by Adminium for each install from 0.3.86 (Studio › Legal texts), numbered as versions.
 * The pages read the newest published version and fall back, kind by kind, to the texts 0.2.2 kept in the settings
 * while Adminium has none of that kind (and the privacy notice and the terms to the app's own words after that).
 *
 *   - All four are needed, always: Bookings shows the withdrawal information and "Cancel a contract" on every page,
 *     whatever the country (gift cards and packs always carry the right), so it names no EU switch.
 *   - The business named on them is the owner's in Studio, else the studio's own settings, read live: its name, the
 *     street and the postcode and town, its e-mail and its phone. Never another install's.
 *   - The update copies the four texts 0.2.2 kept in the settings into the install's version 1, once (safe to run
 *     again; a failure never stops the update, and the next one tries again).
 */
export const LEGAL = {
  kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
  identity: { table: "settings", name: "studio_name", address: ["address_line1", "zip", "city"], email: "email", phone: "phone" },
  import: { settings: { table: "settings", columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" } } },
};

/** 0.1.x kept its tables unprefixed and in another shape: it cannot be updated in place (MOD-14). */
export const UPDATES_FROM = ">=0.2.0";

const ENV = {
  VITE_ADMINIUM_API_BASE_URL: { required: false, example: "https://admin.example.com" },
  VITE_ADMINIUM_PUBLISHABLE_KEY: { required: false, example: "adm_pub_..." },
};

export const STAFF_ROUTES = { today: "/today", calendar: "/calendar", clients: "/clients", sales: "/sales", services: "/services", team: "/team", waiting: "/waiting", reviews: "/reviews", settings: "/settings" };

export const CUSTOMER_ROUTES = {
  home: "/",
  book: "/book",
  booking: "/b",
  paid: "/paid",
  find: "/find",
  signIn: "/sign-in",
  account: "/account",
  reviews: "/reviews",
  giftCards: "/gift-cards",
  giftCard: "/gift-cards",
  packs: "/packs",
  help: "/help",
  policy: "/policy",
  privacy: "/privacy",
  terms: "/terms",
  review: "/review",
  // The legal notice, the withdrawal information, and "Cancel a contract". Never in `EMBED.paths`.
  legalNotice: "/legal-notice",
  withdrawal: "/withdrawal",
  withdraw: "/withdraw",
  cancel: "/cancel",
  // The screens the pages count for the owner's Visitors tab by these names (Adminium 0.3.98), beside those above: an
  // expired link, and one of the studio's pages (`/pages/<address>`; `/pages` alone names no page, as before).
  expired: "/expired",
  page: "/pages",
  // The plans on sale, and a member's own membership: where a member comes back to after paying (`memberships.ts`).
  plans: "/plans",
  membership: "/membership",
};

/**
 * The screens a listed website may frame (cT13, cQ7): looking, booking as a guest, the reviews, and the membership plans.
 * A booking's own page, sign-in, Your visits, joining and Your membership are never declared, so the server refuses to
 * frame them: Join on a framed plans page opens in a new tab.
 */
const EMBED = {
  paths: [
    "/",
    { path: "/book", label: "Book a service", choose: { query: "service", table: "services", value: "id", label: "name", title: "A particular service", any: "Any service" } },
    "/reviews",
    "/plans",
  ],
  modes: ["inline", "button", "floating"],
};

/** The one row a new studio starts with. No opening hours: those are the studio's to set (MOD-5). */
/**
 * The studio's one row, written at install. A new studio's reviews go up at once, holding the ones the filter flags,
 * with no note about the change (an updated studio reads the columns' defaults: check each first, and the note).
 * "Show reviews on our site" is named though it is the column's default: the row's formula over it (`reviews_shown`)
 * is worked out from what the row is written with.
 */
const SEEDS = [{ table: "settings", rows: [{ grid_min: 15, reviews_public: true, reviews_publish: "hold", reviews_publish_note: false }] }];

export function buildManifest(): Record<string, unknown> {
  return {
    kind: "app",
    manifestVersion: 1,
    key: "bookings",
    name: "Bookings",
    version: VERSION,
    publisher: { id: "adminium", name: "Adminium", url: "https://adminium.dev" },
    license: "MIT",
    description: {
      key: "mft.bookings.desc",
      fallback: "Online booking for a studio of specialists: services, each person's hours, deposits, a waiting list and reviews, with a desk for the day's work, all decided by your own database.",
    },
    categories: ["hospitality"],
    compatibility: {
      minAdminiumVersion: MIN_ADMINIUM,
      updatesFrom: UPDATES_FROM,
      engines: ["sqlite", "postgres", "mysql"],
      requires: ["realtime"],
    },
    capabilities: ["file-storage", "email-delivery", "realtime"],
    frontends: [
      { side: "staff", kind: "spa", entry: "index.html", env: ENV, placement: "internal", routes: STAFF_ROUTES, instances: true },
      { side: "customer", kind: "spa", entry: "index.html", env: ENV, routes: CUSTOMER_ROUTES, instances: true, embed: EMBED, skin: { contract: SKIN_CONTRACT } },
    ],
    addOns: ADD_ONS,
    navGroups: NAV_GROUPS,
    requiredSchema: { prefixed: true, tables: TABLES },
    seeds: SEEDS,
    pages: pages(),
    roles: ROLES,
    publicKeys: PUBLIC_KEYS,
    publicAccess: PUBLIC_ACCESS,
    people: PEOPLE,
    payments: PAYMENTS,
    memberships: MEMBERSHIPS,
    books: BOOKS,
    legal: LEGAL,
    // What a studio should ask a lawyer or a tax adviser about, listed in Studio beside the legal texts.
    points: POINTS_TO_CHECK,
    outbox: OUTBOX,
    emailTemplates: emailTemplates(),
    textTemplates: textTemplates(),
    textReplies: TEXT_REPLIES,
    automations: AUTOMATIONS,
    sampleData: { file: "seeds/bookings.sample.json" },
  };
}

/** The file's text: two-space JSON and a final newline. */
export function manifestText(): string {
  return `${JSON.stringify(buildManifest(), null, 2)}\n`;
}
