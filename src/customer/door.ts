/**
 * The customer pages' door into Adminium: the public API, through two browser
 * keys, one client each.
 *
 *   customer  the studio's public face, the three booking doors, the waiting
 *             list, and, once signed in with an e-mailed code, the person's own
 *             bookings, packs and cards;
 *   link      one booking, by the code in its link's fragment.
 *
 * Every figure and every yes or no is Adminium's. The page never sends a price,
 * and a refusal comes back as the server's own code, for `rules.ts` to word.
 *
 * Entries are found in the key's own config, by table and by what they may do,
 * in the order the manifest lists them (`src/manifest/public.ts`).
 */
import {
  createPublicClient,
  newClientKey,
  pictureUrl,
  PublicApiError,
  type ForgetMeResult,
  type HeldSession,
  type PublicClient,
  type PublicConfig,
  type PublicRefConfig,
  type Row,
} from "@adminiumjs/public-client";
import { frameStore } from "@adminiumjs/public-client/frame";

import { listenForSurface, type Gate, type ServedSurface } from "./gate.ts";
import { legalTextsOf, versionToSend, type LegalTexts, type ServedLegal } from "./legal-texts.ts";
import { heldCode, levelsOf, myPointsOf, pointsKnown, rewardsOf, rulesOf, settingsRulesOf, type MyPoints, type PointsAct, type PointsProgram } from "../points.ts";
import type { BookingDoor } from "./rules.ts";
import { PAGE_ADDRESS } from "./route.ts";
import { forgetPurchase } from "./session.ts";
import type { SkinId } from "./skins/looks.ts";
import { membershipsOf } from "./memberships/api.ts";
import { membershipDoor, readStillPaying, type MembershipDoor } from "./memberships/door.ts";
import { refusedStillPaying, StillPays, type StillPaying } from "./memberships/state.ts";
import { keyOf, sessionKeyOf } from "../browser-keys.ts";

export type { Row };

export interface Served {
  baseUrl: string;
  publishableKey: string;
  tables?: Record<string, string>;
  publicKeys?: Record<string, string>;
  rehearsalToken?: string;
  addOns?: Record<string, { present?: boolean }>;
  frameOrigins?: string[];
  /** This install's own skin package, as the config's `skin` entry hands it: the kit checks it before anything is drawn. */
  skin?: unknown;
  /**
   * One of the built-in skins, by id, as a preview or throwaway server names it (the config's `look`, plan 86 K2):
   * worn for this page load instead of the studio's choice, stored nowhere (`skins/served.ts`). A package draws over it.
   */
  look?: SkinId;
  /** What this install takes of its legal texts (Adminium 0.3.86, the config's `legal`); absent: it takes no version. */
  legal?: ServedLegal;
  /** Where this install's live Landing pages are read (`_pages/`), while Adminium serves any to it (the config's `pages`). */
  pages?: { base: string; list: string };
  /** The customer surface the page was served for (Adminium 0.3.83, the config's `surface`); absent: one, open to all. */
  surface?: ServedSurface;
}

/** One of the studio's live Landing pages, as the list of them names it. */
export interface PageEntry {
  address: string;
  title: string;
  language: string;
}

/**
 * A live Landing page as a server without sites serves it (and every Adminium before 0.3.96): the skin kit's version 1
 * served page document (`{ v: 1, title, description, language?, picture?, blocks }`), each picture's `file` its address
 * on this site and each link to another page that page's address. The kit checks it again before drawing.
 */
export interface ServedPageV1 {
  v: 1;
  title: string;
  description: string;
  /** The language the page is written in (a BCP 47 tag), and so its direction. */
  language?: string;
  picture?: unknown;
  blocks: unknown[];
}

/**
 * A live Landing page in the site page format (Adminium 0.3.96 with sites, kit 1.3): a one-page site document, its
 * words by language, each picture's `src` its address on this site and each link to another page that page's address.
 * The kit reads the rest, and checks it, before drawing.
 */
export interface ServedSitePage {
  v: 2;
  rev?: number;
  defaultLanguage: string;
  languages: string[];
  /** The one page. */
  pages: unknown[];
  words: Record<string, Record<string, string>>;
}

/** A live Landing page as the page's own read serves it: the site format, or version 1 where the server still serves that. */
export type ServedPage = ServedPageV1 | ServedSitePage;

/** The studio's Landing pages the guest pages may show; null where Adminium serves none to this install. */
export interface StudioPages {
  /** The live pages, in Adminium's order. Never throws: no answer is none. */
  list(): Promise<PageEntry[]>;
  /** One live page, or null for any page that isn't (a draft, switched off, never made: one same answer). */
  page(address: string): Promise<ServedPage | null>;
}

/** A path on this site (`/…`, never `//…`): the only place the page reads its Landing pages from. */
const SITE_PATH = /^\/(?!\/)[^\s?#]*$/;
/** The list's path, which names the site format (`?v=2`) on a server with sites. */
const LIST_PATH = /^\/(?!\/)[^\s?#]*(?:\?v=2)?$/;

/**
 * The config's `pages` entry (Adminium 0.3.83): where this install's live Landing pages are read, when it serves any.
 * The page asks for it in the site format (`?pages=2`); a server with sites names it only then.
 */
export function pagesOf(value: unknown): { base: string; list: string } | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { base, list } = value as Record<string, unknown>;
  if (typeof base !== "string" || typeof list !== "string" || !SITE_PATH.test(base) || !base.endsWith("/") || !LIST_PATH.test(list)) return null;
  return { base, list };
}

/** One entry of the pages list, or nothing for one that isn't. */
function pageEntry(value: unknown): PageEntry[] {
  if (value === null || typeof value !== "object") return [];
  const { address, title, language } = value as Record<string, unknown>;
  if (typeof address !== "string" || !PAGE_ADDRESS.test(address) || typeof title !== "string" || title.trim() === "") return [];
  return [{ address, title, language: typeof language === "string" ? language : "" }];
}

/**
 * A served page as the guest pages read it, or null for anything else: a one-page site document (the site format,
 * asked for with `?v=2`), or the kit's version 1 document, which a server without sites still sends. The kit checks
 * the rest before drawing.
 */
export function servedPage(value: unknown): ServedPage | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  if (doc["v"] === 2) {
    const { defaultLanguage, languages, pages, words } = doc;
    if (typeof defaultLanguage !== "string" || !Array.isArray(languages) || !Array.isArray(pages) || pages.length !== 1) return null;
    if (words === null || typeof words !== "object" || Array.isArray(words)) return null;
    return doc as unknown as ServedPage;
  }
  if (doc["v"] !== 1 || typeof doc["title"] !== "string" || typeof doc["description"] !== "string" || !Array.isArray(doc["blocks"])) return null;
  if (doc["language"] !== undefined && typeof doc["language"] !== "string") return null;
  return doc as unknown as ServedPage;
}

export interface DoorOptions {
  framed?: boolean;
  fetch?: typeof fetch;
  humanCheck?: boolean;
}

const PREFIX = "bookings_";
const suffixOf = (ref: string) => Number(/_(\d+)$/.exec(ref)?.[1] ?? 1);
const has = (entry: PublicRefConfig, action: PublicRefConfig["actions"][number]) => entry.actions.includes(action);

/** The refs of one table on one key, in the manifest's order. */
function entriesOf(config: PublicConfig, table: string): [string, PublicRefConfig][] {
  return Object.entries(config.refs)
    .filter(([ref]) => ref === table || new RegExp(`^${table}_(claimed|verified|availability|\\d)`).test(ref))
    .sort(([a], [b]) => suffixOf(a) - suffixOf(b));
}

export interface CustomerRefs {
  settings: string;
  categories: string;
  services: string;
  team: string;
  teamServices: string;
  hours: string;
  closures: string;
  giftAmounts: string;
  packs: string;
  availability: string;
  customer: string | null;
  doors: Record<BookingDoor, string>;
  join: string | null;
  buyCard: string | null;
  buyPack: string | null;
  myBookings: string[];
  myWaitlist: string | null;
  leaveList: string | null;
  myPurchases: string | null;
  cancel: string | null;
  move: string | null;
  pay: string | null;
  google: string | null;
  letOfferGo: string | null;
  takeBooked: string | null;
  takePaying: string | null;
  /** "Cancel a contract": null on an install from before it. */
  withdraw: string | null;
  /** The membership plans on sale and what each covers; null on an install from before memberships. */
  plans: string | null;
  planServices: string | null;
  /** A member's own membership rows and their periods, for their last payments; null where the install serves none. */
  members: string | null;
  periods: string | null;
  /** The points program's row; null on an install from before points. */
  pointsRules: string | null;
}

export interface LinkRefs {
  read: string;
  availability: string | null;
  cancel: string;
  move: string;
  pay: string;
  google: string;
  takeBooked: string;
  takePaying: string;
  letOfferGo: string | null;
  codes: string | null;
}

export function customerRefs(config: PublicConfig, tables: Readonly<Record<string, string>> = {}): CustomerRefs {
  const t = (name: string) => tables[name] ?? `${PREFIX}${name}`;
  const of = (name: string) => entriesOf(config, t(name));
  const read = (name: string) => of(name).find(([, e]) => has(e, "read"))?.[0] ?? t(name);
  const bookings = of("bookings");
  const creates = bookings.filter(([, e]) => has(e, "create")).map(([r]) => r);
  const reads = bookings.filter(([, e]) => has(e, "read") && e.kind !== "availability").map(([r]) => r);
  const updates = bookings.filter(([, e]) => has(e, "update"));
  const updating = (column: string) => updates.find(([, e]) => e.writable.includes(column))?.[0] ?? null;
  // In the manifest's order: the cancel, then taking an offer as it is, then through paying. From 0.2.2 the two takes
  // also take the early-start tick; an install from before has them as the state alone.
  const stateOnly = updates.filter(([, e]) => e.writable.length === 1 && e.writable[0] === "state").map(([r]) => r);
  const takes = updates.filter(([, e]) => e.writable.length === 2 && e.writable.includes("state") && e.writable.includes("early_start")).map(([r]) => r);
  const purchases = of("purchases");
  const purchaseCreates = purchases.filter(([, e]) => has(e, "create")).map(([r]) => r);
  const waitlist = of("waitlist");
  return {
    settings: read("settings"),
    categories: read("categories"),
    services: read("services"),
    team: read("team"),
    teamServices: read("team_services"),
    hours: read("opening_hours"),
    closures: read("closures"),
    giftAmounts: read("gift_amounts"),
    packs: read("pack_products"),
    availability: bookings.find(([, e]) => e.kind === "availability")?.[0] ?? `${t("bookings")}_availability`,
    customer: config.claim?.ref ?? null,
    // The members' door is the fourth: an install from before memberships has none, and books no members-only service.
    doors: { studio: creates[0] ?? "", money: creates[1] ?? "", off: creates[2] ?? "", member: creates[3] ?? "" },
    join: waitlist.find(([, e]) => has(e, "create"))?.[0] ?? null,
    buyCard: purchaseCreates[0] ?? null,
    buyPack: purchaseCreates[1] ?? null,
    myBookings: reads,
    myWaitlist: waitlist.find(([, e]) => has(e, "read"))?.[0] ?? null,
    leaveList: waitlist.find(([, e]) => has(e, "update"))?.[0] ?? null,
    myPurchases: purchases.find(([, e]) => has(e, "read"))?.[0] ?? null,
    cancel: stateOnly[0] ?? null,
    takeBooked: takes[0] ?? stateOnly[1] ?? null,
    takePaying: takes[1] ?? stateOnly[2] ?? null,
    move: updating("starts_at"),
    pay: updating("pay_started"),
    google: updating("google_pressed"),
    letOfferGo: updating("lapsed_by"),
    withdraw: of("withdrawals").find(([, e]) => has(e, "create"))?.[0] ?? null,
    plans: of("membership_plans").find(([, e]) => has(e, "read"))?.[0] ?? null,
    planServices: of("plan_services").find(([, e]) => has(e, "read"))?.[0] ?? null,
    members: of("memberships").find(([, e]) => has(e, "read"))?.[0] ?? null,
    periods: of("membership_periods").find(([, e]) => has(e, "read"))?.[0] ?? null,
    pointsRules: of("points_rules").find(([, e]) => has(e, "read"))?.[0] ?? null,
  };
}

export function linkRefs(config: PublicConfig, tables: Readonly<Record<string, string>> = {}): LinkRefs {
  const table = tables["bookings"] ?? `${PREFIX}bookings`;
  const entries = entriesOf(config, table);
  const read = entries.find(([, e]) => has(e, "read"))?.[0] ?? `${table}_claimed`;
  const updates = entries.filter(([, e]) => has(e, "update"));
  const stateOnly = updates.filter(([, e]) => e.writable.length === 1 && e.writable[0] === "state").map(([r]) => r);
  const takes = updates.filter(([, e]) => e.writable.length === 2 && e.writable.includes("state") && e.writable.includes("early_start")).map(([r]) => r);
  const updating = (column: string) => updates.find(([, e]) => e.writable.includes(column))?.[0] ?? "";
  const codesTable = tables["booking_codes"] ?? `${PREFIX}booking_codes`;
  return {
    read,
    availability: entries.find(([, e]) => e.kind === "availability")?.[0] ?? null,
    cancel: stateOnly[0] ?? "",
    move: updating("starts_at"),
    pay: updating("pay_started"),
    google: updating("google_pressed"),
    takeBooked: takes[0] ?? stateOnly[1] ?? "",
    takePaying: takes[1] ?? stateOnly[2] ?? "",
    letOfferGo: updates.find(([, e]) => e.writable.includes("lapsed_by"))?.[0] ?? null,
    codes: Object.keys(config.refs).find((r) => r.startsWith(codesTable)) ?? null,
  };
}

/**
 * The boxes a booking's write carries, each only through a door that takes its column (a page newer than the
 * install's manifest must not send a column the door would refuse) and only when ticked:
 *   - the review box, the person's standing "no" (cQ10);
 *   - the box for texts, a yes for the number typed;
 *   - the early-start tick, only ever `true`.
 */
export function boxesFor(writable: readonly string[], ticked: { noReview?: boolean | undefined; texts?: boolean | undefined; early?: boolean | undefined }): Record<string, true> {
  return {
    ...(writable.includes("no_review_request") && ticked.noReview === true ? { no_review_request: true as const } : {}),
    ...(writable.includes("texts_ok") && ticked.texts === true ? { texts_ok: true as const } : {}),
    ...(writable.includes("early_start") && ticked.early === true ? { early_start: true as const } : {}),
  };
}

/** The points rate the page showed, for Offers to hold to the rates it had then: only through a door that takes it, and only where the program's row says Offers does. */
export function rateFor(writable: readonly string[], program: PointsProgram | null): Record<string, string> {
  if (program?.rated !== true || !["points_by", "points_each", "points_from"].every((column) => writable.includes(column))) return {};
  return { points_by: program.rules.by, points_each: String(program.rules.each), points_from: String(program.rules.from) };
}

// ── where a session is kept ─────────────────────────────────────────────────

type Store = { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void };

function tabStore(): Store {
  return {
    get(key) {
      try {
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        sessionStorage.setItem(key, value);
      } catch {
        // kept for the page's life only
      }
    },
    remove(key) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // nothing kept
      }
    },
  };
}

const slot = (purpose: string) => sessionKeyOf(purpose);
const PROVED_SLOT = () => keyOf("provedAt");
const FORGET_WITHIN_MS = 9 * 60_000;

function readSession(store: Store, purpose: string): HeldSession | undefined {
  try {
    const raw = store.get(slot(purpose));
    if (raw === null) return undefined;
    const held = JSON.parse(raw) as HeldSession;
    return typeof held?.token === "string" && typeof held.expiresAt === "number" && held.expiresAt > Date.now() ? held : undefined;
  } catch {
    return undefined;
  }
}

// ── the door ────────────────────────────────────────────────────────────────

export interface Booked {
  row: Row;
  /** The new booking's own link code. Never kept in an address the server logs. */
  token: string | null;
  payUrl: string | null;
  replayed: boolean;
}

export interface BookingValues {
  service_id: unknown;
  team_id?: unknown;
  starts_at: string;
  name: string;
  email: string;
  phone?: string;
  note?: string;
  language: string;
  channel: "page" | "embed";
  no_review?: boolean;
  /** The box for texts, ticked. Sent only with a number it can stand for. */
  texts?: boolean;
  /** The early-start tick, ticked. Sent only where the install's door takes it. */
  early?: boolean;
}

/** What "Cancel a contract" sends: as typed, nothing looked up. */
export interface WithdrawalValues {
  name: string;
  order_ref: string;
  scope: "all" | "some";
  which?: string;
  email: string;
  language: string;
}

/** What it answers: the reference and the moment Adminium received it, nothing else. */
/** Whether "Cancel a contract" can be sent from this page (`LumenDoor.withdrawState`). */
export type WithdrawState = "open" | "none" | "unreachable";

export interface WithdrawalReceipt {
  number: string | null;
  receivedAt: string | null;
}

export interface Held {
  packs: Row[];
  cards: Row[];
}

/** What a visit would come to, as Adminium works it out with nothing saved. */
export interface Priced {
  price: number;
  /** What codes, a reward or a member's price take off. */
  discount: number;
  /** What is due online to book it. */
  due: number;
}

/** Offers & gift cards' own public entries for points, as it names them on every app's key. */
const POINTS_REFS = {
  rewards: "offers_points_rewards",
  levels: "offers_points_levels",
  // The program itself, from the Offers that shows it to a page.
  settings: "offers_settings",
  member: "offers_points_members_verified",
  lots: "offers_points_lots_verified",
  entries: "offers_points_entries_verified",
  vouchers: "offers_vouchers_verified",
  act: "offers_points_actions_verified",
} as const;

export interface StudioRows {
  settings: Row;
  categories: Row[];
  services: Row[];
  team: Row[];
  teamServices: Row[];
  hours: Row[];
  closures: Row[];
  giftAmounts: Row[];
  packs: Row[];
  paymentsOnline: boolean;
  timezone: string;
  currency: string;
  now: Date;
  /** The studio's logo's address, as the public API serves the picture; absent or null while it has none. */
  logo?: string | null;
  /** The studio's legal texts as Adminium keeps them for this install (0.3.86); absent or null where it keeps none. */
  legal?: LegalTexts | null;
}

export interface ReviewPage {
  count: number;
  average: number;
  /** Five stars first. */
  bars: number[];
  list: Row[];
  /** Where the next page starts; null at the end. */
  next: number | null;
}

/** Where a sent review is, as Adminium answered: on the site now, or waiting to be checked (never why). */
export type ReviewSent = "published" | "waiting";
type TakenReply = { data?: { state?: unknown } } | undefined;
/** The reply's `state` (Adminium 0.4.0-rc.5); a server without it, or any other word, waits. */
export const sentOf = (reply: TakenReply): ReviewSent => (reply?.data?.state === "published" ? "published" : "waiting");

export interface ReviewLink {
  open: boolean;
  reviewedAt: string | null;
  shownName: string;
  about: string;
  detail: string | null;
}

export class LumenDoor {
  readonly client: PublicClient;
  readonly linkClient: PublicClient | null;
  /** One sale, by its own link: only for the way back from the pay page. */
  readonly saleClient: PublicClient | null;
  readonly served: Served;
  private readonly store: Store;
  private readonly fetchImpl: typeof fetch;
  private refsCache: Promise<CustomerRefs> | null = null;
  private linkRefsCache: Promise<LinkRefs> | null = null;
  private provedAt: number | null = null;

  /** The last refusal heard for the surface's own reason (`gate.ts`), and who is told of each. */
  private gate: Gate | null = null;
  private onGate: ((gate: Gate) => void) | null = null;
  /** Where the last sign-in link or code said it opens, when that is another surface's address; taken once. */
  private elsewhere: string | null = null;

  constructor(served: Served, options: DoorOptions = {}) {
    this.served = served;
    // Every answer is listened to for what it says of the customer surface, before the client reads it.
    this.fetchImpl = listenForSurface(options.fetch, {
      refused: (gate) => {
        // A closed surface stays closed.
        if (this.gate !== "closed") this.gate = gate;
        this.onGate?.(this.gate);
      },
      elsewhere: (home) => {
        this.elsewhere = home;
      },
    });
    this.store = options.framed === true ? frameStore() : tabStore();
    const common = {
      baseUrl: served.baseUrl,
      fetch: this.fetchImpl,
      ...(options.humanCheck === undefined ? {} : { humanCheck: options.humanCheck }),
      ...(options.framed === true ? { framed: true } : {}),
      ...(served.rehearsalToken === undefined ? {} : { csrfToken: served.rehearsalToken }),
    };
    const make = (publishableKey: string, purpose: string) => {
      const session = readSession(this.store, purpose);
      return createPublicClient({
        ...common,
        publishableKey,
        ...(session === undefined ? {} : { session }),
        onSessionChange: (held: HeldSession | null) => {
          if (held === null) this.store.remove(slot(purpose));
          else this.store.set(slot(purpose), JSON.stringify(held));
        },
      });
    };
    const main = make(served.publishableKey, "customer");
    if (main === null) throw new Error("no Adminium to talk to");
    this.client = main;
    const linkKey = served.publicKeys?.["link"];
    this.linkClient = linkKey === undefined ? null : make(linkKey, "link");
    const saleKey = served.publicKeys?.["sale"];
    this.saleClient = saleKey === undefined ? null : make(saleKey, "sale");
  }

  refs(): Promise<CustomerRefs> {
    this.refsCache ??= this.client.config().then((config) => customerRefs(config, this.served.tables));
    return this.refsCache;
  }

  linkRefs(): Promise<LinkRefs> {
    if (this.linkClient === null) return Promise.reject(new Error("no link key"));
    this.linkRefsCache ??= this.linkClient.config().then((config) => linkRefs(config, this.served.tables));
    return this.linkRefsCache;
  }

  addOn(key: string): boolean {
    return this.served.addOns?.[key]?.present === true;
  }

  // ── memberships (Adminium 0.4.0-rc.14) ──────────────────────────────────

  private membershipsDoor: MembershipDoor | null | undefined;

  /**
   * Memberships, where the client the page is built with and the Adminium behind it have them; null otherwise, and the
   * pages then show none. The studio's rows are read through the refs the install's key names.
   */
  memberships(): MembershipDoor | null {
    if (this.membershipsDoor !== undefined) return this.membershipsDoor;
    const calls = membershipsOf(this.client);
    const rows = (pick: (refs: CustomerRefs) => string | null, limit: number) => async () => {
      const ref = pick(await this.refs());
      return ref === null ? [] : (await this.client.list<Row>(ref, { limit })).data;
    };
    this.membershipsDoor =
      calls === null
        ? null
        : membershipDoor(calls, {
            plans: rows((r) => r.plans, 50),
            planServices: rows((r) => r.planServices, 100),
            members: rows((r) => (this.signedIn() ? r.members : null), 20),
            periods: rows((r) => (this.signedIn() ? r.periods : null), 100),
          });
    return this.membershipsDoor;
  }

  /** Whether the install has the members' door, through which a member books a members-only service. */
  async hasMemberDoor(): Promise<boolean> {
    return (await this.refs()).doors.member !== "";
  }

  // ── visit counting (Adminium 0.3.98) ──────────────────────────────────────

  /**
   * The guest is shown one of the studio's screens, by the name the manifest's customer `routes` give it, for the
   * owner's Visitors tab. Adminium decides whether it is counted; nothing waits for it, nothing throws.
   */
  seen(screen: string): void {
    this.client.pageSeen(screen);
  }

  /**
   * The guest picked a service to book: its one row is read, which is what Adminium counts as a look at it (a list
   * never is). Its answer is not needed; nothing throws.
   */
  looked(serviceId: string): void {
    void this.refs()
      .then((refs) => this.client.get(refs.services, serviceId))
      .catch(() => undefined);
  }

  // ── the customer surface (Adminium 0.3.83) ────────────────────────────────

  /** The surface the page was served for; null where the config names none (one surface, open to all). */
  surface(): ServedSurface | null {
    return this.served.surface ?? null;
  }

  /** Why Adminium last refused this page for the surface's own reason; null while it never has. */
  heardGate(): Gate | null {
    return this.gate;
  }

  /** Told whenever Adminium refuses a request for the surface's own reason; null stops telling. */
  onSurfaceRefused(listener: ((gate: Gate) => void) | null): void {
    this.onGate = listener;
  }

  /**
   * Where the last sign-in link or code said it opens, when that is another customer surface's address (Adminium
   * refused it here with `SURFACE_ELSEWHERE`, having spent nothing); taken once. Null: nothing said.
   */
  linkElsewhere(): string | null {
    const home = this.elsewhere;
    this.elsewhere = null;
    return home;
  }

  /** A call the client has no word for, with the session and key of the client it goes through. */
  async raw<T>(client: PublicClient, key: string, path: string, init: RequestInit = {}): Promise<T> {
    const session = client.session();
    const headers: Record<string, string> = {
      authorization: `Bearer ${key}`,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      ...(session === null ? {} : { "x-adminium-public-session": session.token }),
      ...(init.method !== undefined && init.method !== "GET" && this.served.rehearsalToken !== undefined ? { "x-adminium-csrf": this.served.rehearsalToken } : {}),
    };
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.served.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new PublicApiError("PUBLIC_NETWORK_UNAVAILABLE", 0, `could not reach ${this.served.baseUrl}: ${String(cause)}`, undefined, {});
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; params?: Record<string, unknown> } } | null;
    if (!res.ok) {
      const error = body?.error;
      throw new PublicApiError((error?.code ?? "PUBLIC_UPSTREAM_UNAVAILABLE") as never, res.status, error?.message ?? `HTTP ${String(res.status)}`, undefined, error?.params ?? {});
    }
    return body as T;
  }

  // ── the studio's legal texts (Adminium 0.3.86) ──────────────────────────

  /**
   * Adminium's legal texts for this install (`GET /public/legal`, open on every surface): the newest published version,
   * its texts and the business. Null where Adminium keeps none for the studio (an install not yet updated, a read that
   * failed): the pages then show the settings' own texts. Read once a page; `fresh` reads again.
   */
  legalTexts(fresh = false): Promise<LegalTexts | null> {
    if (fresh || this.legal$ === null) {
      this.legal$ = this.client.legal().then((data) => legalTextsOf({ data }), () => null);
    }
    return this.legal$;
  }
  private legal$: Promise<LegalTexts | null> | null = null;

  /** The texts read again, after Adminium said a newer version was published while the customer booked or bought. */
  rereadLegal(): Promise<LegalTexts | null> {
    return this.legalTexts(true);
  }

  /** Where the key's `/public/config` says a create sends the version, by ref (the client's typed `legal`, 0.3.87). */
  private legalByRef(): Promise<Record<string, string> | null> {
    return this.client.config().then(
      (config) => config.legal?.legalVersion ?? null,
      () => null,
    );
  }

  /**
   * The version of the legal texts this create sends, and in which column: the one the page showed, and only where this
   * install takes one (`legal-texts.ts`), so a page newer than the install's manifest never sends a column it would
   * refuse. Null: send nothing.
   */
  async legalVersionFor(table: "bookings" | "purchases", ref: string, writable: readonly string[]): Promise<{ column: string; value: string } | null> {
    const shown = (await this.legalTexts())?.version ?? null;
    if (shown === null) return null;
    const byTable = this.served.legal ?? null;
    return versionToSend(shown, { table, ref, writable }, byTable, byTable === null ? await this.legalByRef() : null);
  }

  // ── making a booking ──────────────────────────────────────────────────────

  /**
   * Whether the studio can send texts at all (a provider and a sender set, texts not switched off): the box for texts is drawn
   * only then. It says nothing of the account. Any doubt hides the box: a guest is never asked for a yes to texts
   * that cannot go.
   */
  async textsReady(): Promise<boolean> {
    try {
      return (await this.client.texts.ready()) === true;
    } catch {
      return false;
    }
  }

  /**
   * Whether this install's door takes the early-start tick: a page newer than the install's manifest must not send a
   * column the door would refuse, so an install not yet updated books as it did, with no tick asked for.
   */
  async takesTick(door: BookingDoor): Promise<boolean> {
    const refs = await this.refs();
    const config = await this.client.config();
    return (config.refs[refs.doors[door]]?.writable ?? []).includes("early_start");
  }

  async book(door: BookingDoor, values: BookingValues, clientKey: string, children?: { codes?: string[]; card?: string | null }): Promise<Booked> {
    const refs = await this.refs();
    const { no_review: noReview, texts, early, ...sent } = values;
    const config = await this.client.config();
    const writable = config.refs[refs.doors[door]]?.writable ?? [];
    const legal = await this.legalVersionFor("bookings", refs.doors[door], writable);
    const write = {
      ...sent,
      ...boxesFor(writable, { noReview, texts: texts === true && sent.phone !== undefined, early }),
      ...rateFor(writable, this.shownProgram),
      ...(legal === null ? {} : { [legal.column]: legal.value }),
      client_key: clientKey,
    };
    const kids = {
      ...(children?.codes !== undefined && children.codes.length > 0 ? { booking_codes: children.codes.map((typed) => ({ values: { typed } })) } : {}),
      ...(children?.card ? { payments: [{ values: { card_code: children.card } }] } : {}),
    };
    const made = await this.client.createTree<Row>(refs.doors[door], { values: write, ...(Object.keys(kids).length === 0 ? {} : { children: kids }) });
    this.holdLink(made.link);
    return { row: made.data, token: made.link?.token ?? null, payUrl: made.payUrl, replayed: made.replayed };
  }

  /** The session a create handed over on the row's own link. */
  private holdLink(link: { session: string | null; expiresAt: number | null } | null, client: PublicClient | null = this.linkClient): void {
    if (link?.session == null || client === null) return;
    client.adoptSession({ token: link.session, expiresAt: link.expiresAt ?? Date.now() + 3_600_000, level: "verified" });
  }

  /** Whether this tab holds the booking's own link, which is how a page just made goes on. */
  holdsLink(): boolean {
    return this.linkClient?.session() != null;
  }

  /** Whether this tab holds a sale's own link. */
  holdsSale(): boolean {
    return this.saleClient?.session() != null;
  }

  newKey(): string {
    return newClientKey();
  }

  // ── "Cancel a contract" ─────────────────────────────────────────

  /**
   * Whether "Cancel a contract" can be sent from here: `open`; `none` on an install from before it, which has no door
   * for it; or `unreachable` when the studio's config could not be read just now. The page says the last apart from the
   * second, since a slow network must never read as "no online cancellation here" (§ 356a BGB keeps the button there for
   * the whole period). A failed read is not kept, so "Try again" reads it afresh.
   */
  async withdrawState(): Promise<WithdrawState> {
    const asked = this.refs();
    try {
      return (await asked).withdraw === null ? "none" : "open";
    } catch {
      if (this.refsCache === asked) this.refsCache = null;
      return "unreachable";
    }
  }

  /** Sends what was typed. The answer is the same whether a booking or a purchase of that number exists or not. */
  async withdraw(values: WithdrawalValues, clientKey: string): Promise<WithdrawalReceipt> {
    const refs = await this.refs();
    if (refs.withdraw === null) throw new PublicApiError("PUBLIC_REF_NOT_FOUND" as never, 404, "no way to cancel a contract here", undefined, {});
    const row = await this.client.create<Row>(refs.withdraw, { ...values, client_key: clientKey });
    return { number: typeof row["number"] === "string" ? row["number"] : null, receivedAt: typeof row["received_at"] === "string" ? row["received_at"] : null };
  }

  /**
   * What every surface keeps open, read when the studio itself is not (a surface closed, or for invited customers only):
   * the settings, so the legal pages and "Cancel a contract" draw with no sign-in. Every other list is empty.
   */
  async essentials(): Promise<StudioRows> {
    const refs = await this.refs();
    const settings = (await this.client.list<Row>(refs.settings, { limit: 1 })).data;
    const config = await this.client.config().catch(() => null);
    return {
      settings: settings[0] ?? {},
      logo: config === null ? null : this.logoOf(config, refs.settings, settings[0]),
      categories: [],
      services: [],
      team: [],
      teamServices: [],
      hours: [],
      closures: [],
      giftAmounts: [],
      packs: [],
      paymentsOnline: false,
      timezone: config?.timezone ?? "UTC",
      currency: config?.currency ?? "USD",
      now: new Date(),
      legal: await this.legalTexts(),
    };
  }

  // ── the studio's Landing pages (Adminium 0.3.83, the Landing pages add-on) ──

  /**
   * The studio's live Landing pages, read beside the page (`_pages/`) as plain data with the page's own cookies only. A
   * page is asked for in the site format (`?v=2`); a server without sites reads that as nothing and sends version 1.
   */
  pages(): StudioPages | null {
    const where = this.served.pages;
    if (where === undefined) return null;
    const get = (url: string) => this.fetchImpl(url, { credentials: "same-origin", cache: "no-store" });
    return {
      list: async () => {
        try {
          const res = await get(where.list);
          if (!res.ok) return [];
          const doc = (await res.json()) as { pages?: unknown };
          return Array.isArray(doc.pages) ? doc.pages.flatMap(pageEntry) : [];
        } catch {
          return [];
        }
      },
      page: async (address) => {
        if (!PAGE_ADDRESS.test(address)) return null;
        try {
          const res = await get(`${where.base}${encodeURIComponent(address)}?v=2`);
          if (!res.ok) return null;
          return servedPage(await res.json());
        } catch {
          return null;
        }
      },
    };
  }

  // ── the studio ────────────────────────────────────────────────────────────

  async studio(): Promise<StudioRows> {
    const [config, refs] = await Promise.all([this.client.config(), this.refs()]);
    const all = async (ref: string, limit = 100) => (await this.client.list<Row>(ref, { limit })).data;
    const quiet = async (ref: string) => {
      try {
        return await all(ref);
      } catch {
        return [];
      }
    };
    const [settings, categories, services, team, teamServices, hours, closures, giftAmounts, packs, payments, legal] = await Promise.all([
      all(refs.settings, 1),
      all(refs.categories),
      all(refs.services),
      all(refs.team),
      all(refs.teamServices),
      all(refs.hours),
      quiet(refs.closures),
      quiet(refs.giftAmounts),
      quiet(refs.packs),
      this.client.payments.available().catch(() => ({ online: false })),
      this.legalTexts(),
    ]);
    return {
      settings: settings[0] ?? {},
      categories,
      services,
      team,
      teamServices,
      hours,
      closures,
      giftAmounts,
      packs,
      paymentsOnline: payments.online,
      legal,
      timezone: config.timezone,
      currency: config.currency ?? "USD",
      now: await this.client.now(),
      logo: this.logoOf(config, refs.settings, settings[0]),
    };
  }

  /** The address of the studio's logo, where its settings row has one and the key shows it. */
  private logoOf(config: PublicConfig, ref: string, row: Row | undefined): string | null {
    if (row === undefined || row["id"] === undefined || row["id"] === null) return null;
    return pictureUrl(this.served.baseUrl, config, ref, String(row["id"]), "logo", row["logo"]);
  }

  /** The client and ref to read free times through: a move by its link reads them on the link, so its own time is left out. */
  private async freeTimes(viaLink: boolean): Promise<{ client: PublicClient; ref: string }> {
    if (viaLink && this.linkClient !== null) {
      const ref = (await this.linkRefs()).availability;
      if (ref !== null) return { client: this.linkClient, ref };
    }
    return { client: this.client, ref: (await this.refs()).availability };
  }

  async days(kind: string, who: string | null, from: string, days: number, exclude?: string, signal?: AbortSignal, viaLink = false) {
    const { client, ref } = await this.freeTimes(viaLink);
    return client.bookingDays(ref, { kind, resource: who ?? "any", from, days, ...(exclude === undefined ? {} : { exclude }) }, signal);
  }

  async times(kind: string, who: string | null, date: string, exclude?: string, signal?: AbortSignal, viaLink = false) {
    const { client, ref } = await this.freeTimes(viaLink);
    return client.bookingTimes(ref, { kind, resource: who ?? "any", date, ...(exclude === undefined ? {} : { exclude }) }, signal);
  }

  // ── signing in ────────────────────────────────────────────────────────────

  requestSignIn(email: string, lang: string) {
    return this.client.requestLink({ email, lang });
  }

  async verifySignIn(email: string, code: string) {
    const result = await this.client.verifyLinkCode({ email, code });
    if (result.ok) this.markProved();
    return result;
  }

  async openSignInLink(token: string): Promise<boolean> {
    // The client answers the surface the session is on (0.3.87); the page reads where to go from the refusal itself.
    const opened = (await this.client.openLink(token)) !== false;
    if (opened) this.markProved();
    return opened;
  }

  /**
   * Whether the delete would still be taken: the server wants a mailbox proved in the last ten minutes. Asked first, so
   * the page asks for a new code before the sheet, not after it. A minute short, for the time it takes to read the sheet.
   */
  mayForget(): boolean {
    const at = this.provedAt ?? Number(this.store.get(PROVED_SLOT()) ?? 0);
    return at > 0 && Date.now() - at < FORGET_WITHIN_MS;
  }

  /** Held in memory too: a browser may refuse the tab's storage, and that must not bar someone from deleting their details. */
  private markProved(): void {
    this.provedAt = Date.now();
    this.store.set(PROVED_SLOT(), String(this.provedAt));
  }

  signedIn(): boolean {
    return this.client.session()?.level === "verified";
  }

  /** Ends every session this tab holds: the person's, and any booking's or sale's own link, so the next person at this screen has none. */
  async signOut(): Promise<void> {
    this.provedAt = null;
    this.store.remove(PROVED_SLOT());
    forgetPurchase();
    await Promise.allSettled([this.client.signOut(), this.linkClient?.signOut(), this.saleClient?.signOut()]);
  }

  async me(): Promise<Row | null> {
    const refs = await this.refs();
    if (refs.customer === null || !this.signedIn()) return null;
    return (await this.client.list<Row>(refs.customer, { limit: 1 })).data[0] ?? null;
  }

  async setAskReviews(id: unknown, on: boolean): Promise<void> {
    const refs = await this.refs();
    if (refs.customer !== null) await this.client.update(refs.customer, String(id), { review_requests: on });
  }

  /** Every booking of the signed-in person, from both halves of the read. A failed read throws: it never reads as "no visits". */
  async myBookings(): Promise<Row[]> {
    const refs = await this.refs();
    const byId = new Map<string, Row>();
    for (const ref of refs.myBookings) {
      for (let cursor: string | undefined, pages = 0; pages < 20; pages += 1) {
        const page = await this.client.list<Row>(ref, { limit: 100, ...(cursor === undefined ? {} : { cursor }) });
        for (const row of page.data) byId.set(String(row["id"]), row);
        const next = page.cursor?.next ?? null;
        if (next === null || page.data.length === 0) break;
        cursor = next;
      }
    }
    return [...byId.values()];
  }

  async myWaitlist(): Promise<Row[]> {
    const refs = await this.refs();
    if (refs.myWaitlist === null) return [];
    return (await this.client.list<Row>(refs.myWaitlist, { limit: 50 })).data;
  }

  async leaveList(id: unknown): Promise<void> {
    const refs = await this.refs();
    if (refs.leaveList !== null) await this.client.update(refs.leaveList, String(id), { state: "closed" });
  }

  /** What Offers holds for the address this session proved. Without Offers: nothing. A failed read throws: it is not "no packs". */
  async held(): Promise<Held> {
    const read = async (ref: string) => {
      try {
        return (await this.client.list<Row>(ref, { limit: 50 })).data;
      } catch (error) {
        if (error instanceof PublicApiError && (error.status === 404 || error.code === "PUBLIC_REF_NOT_FOUND" || error.code === "PUBLIC_SWITCHED_OFF")) return [];
        throw error;
      }
    };
    const [packs, cards] = await Promise.all([read("offers_vouchers_verified"), read("offers_gift_cards_verified")]);
    return { packs, cards };
  }

  /**
   * A visit as a question, with nothing saved. A door that asks for the early-start tick (a visit less than 14 days
   * ahead) refuses the question without it as well, so the question carries it; whether the person asks for it is
   * between them and the box, and only the booking itself says so.
   */
  private async askedOf(ref: string, values: BookingValues): Promise<Record<string, unknown>> {
    const { no_review: _box, texts: _texts, early: _early, ...sent } = values;
    return { ...sent, ...boxesFor((await this.client.config()).refs[ref]?.writable ?? [], { early: true }) };
  }

  /** Whether Offers would take this pack on this booking: asked of Offers itself, with nothing saved. */
  async packCovers(door: BookingDoor, values: BookingValues, packId: unknown): Promise<boolean> {
    const refs = await this.refs();
    const sent = await this.askedOf(refs.doors[door], values);
    try {
      const quote = await this.client.quote<Row>(refs.doors[door], { values: sent, children: { booking_codes: [{ values: { typed: `held:${String(packId)}` } }] } });
      return quote.applied.some((one) => one.kind === "pack" || one.kind === "voucher") || Number(quote.data["discount"] ?? 0) > 0;
    } catch (error) {
      if (error instanceof PublicApiError && error.status >= 400 && error.status < 500 && error.code !== "PUBLIC_RATE_LIMITED") return false;
      throw error;
    }
  }

  // ── points, kept by Offers & gift cards ───────────────────────────────────

  private async rowsOf(ref: string): Promise<Row[]> {
    return (await this.client.list<Row>(ref, { limit: 100 })).data;
  }

  /** The program as the page shows it now: what a booking made here goes with. */
  private shownProgram: PointsProgram | null = null;

  /** The studio's points program, or null where it keeps none. */
  async pointsProgram(): Promise<PointsProgram | null> {
    this.shownProgram = await this.readProgram();
    return this.shownProgram;
  }

  private async readProgram(): Promise<PointsProgram | null> {
    const config = await this.client.config();
    // Offers brings its entries to the page's key while it is in use for the app. Those for a signed-in person alone are
    // not named to a visitor, so the ones anybody may know of are looked for. The rules are Offers' own; from one that
    // shows them to no page, this app's row has them. The row also says whether a visit hands its points over at all.
    const rules = (await this.refs()).pointsRules;
    if (rules === null || !(POINTS_REFS.rewards in config.refs) || !(POINTS_REFS.lots in config.refs)) return null;
    const own = (await this.rowsOf(rules))[0];
    if (!pointsKnown(own)) return null;
    const said = POINTS_REFS.settings in config.refs ? settingsRulesOf((await this.rowsOf(POINTS_REFS.settings))[0]) : rulesOf(own);
    if (said === null) return null;
    const [levels, rewards] = await Promise.all([this.rowsOf(POINTS_REFS.levels), this.rowsOf(POINTS_REFS.rewards)]);
    return { rules: said, rated: Number(own?.["points_rated"] ?? 0) === 1, levels: levelsOf(levels), rewards: rewardsOf(rewards) };
  }

  /** The signed-in person's own points. `today` is the studio's day: a reward ends by it, never by this device's clock. */
  async myPoints(program: PointsProgram, today: string): Promise<MyPoints> {
    const [members, lots, entries, vouchers] = await Promise.all([this.rowsOf(POINTS_REFS.member), this.rowsOf(POINTS_REFS.lots), this.rowsOf(POINTS_REFS.entries), this.rowsOf(POINTS_REFS.vouchers)]);
    return myPointsOf({ members, lots, entries, vouchers }, program, today);
  }

  async pointsAct(act: PointsAct, clientKey: string): Promise<void> {
    const values =
      act.kind === "join" ? { ...(act.name === null || act.name.trim() === "" ? {} : { name: act.name.trim().slice(0, 80) }), language: act.language }
      : act.kind === "swap" ? { reward_id: Number(act.reward) }
      : act.kind === "undo" ? { voucher_id: Number(act.voucher) }
      : {};
    await this.client.createTree<Row>(POINTS_REFS.act, { values: { kind: act.kind, ...values, client_key: clientKey } });
  }

  /** What this visit comes to, with a reward they hold when one is named: asked of Adminium, with nothing saved. */
  async priceVisit(door: BookingDoor, values: BookingValues, reward: string | null): Promise<Priced> {
    const refs = await this.refs();
    const sent = await this.askedOf(refs.doors[door], values);
    const quote = await this.client.quote<Row>(refs.doors[door], { values: sent, ...(reward === null ? {} : { children: { booking_codes: [{ values: { typed: heldCode(reward) } }] } }) });
    return { price: Number(quote.data["price"] ?? 0), discount: Number(quote.data["discount"] ?? 0), due: Number(quote.data["pay_due"] ?? 0) };
  }

  /** Why the person may not delete their details yet, or null: read before the page asks, and again before the delete. */
  async stillPaying(): Promise<StillPaying | null> {
    return readStillPaying(this.memberships(), Date.now());
  }

  /**
   * Deletes the person's details, and nothing before it: Adminium takes the delete or refuses it whole, and their visits
   * ahead are cancelled and the waiting list left by the studio's own rules once it is done (`manifest/automations.ts`).
   * So a refused delete, or a connection lost on the way, never leaves somebody with their details kept and their visits
   * gone. Looks at their memberships first, whatever the Adminium behind it: one that goes on charging would do so after
   * they can no longer open the page that cancels it.
   */
  async forgetMe(): Promise<ForgetMeResult> {
    let left: ForgetMeResult;
    try {
      const paying = await this.stillPaying();
      if (paying !== null) throw new StillPays(paying);
      left = await this.client.forgetMe();
    } catch (error) {
      const refused = refusedStillPaying(error);
      if (refused !== null) throw new StillPays(refused);
      // No answer came back, now or the time before: the delete may have been made all the same, and the session says so.
      const said = error instanceof StillPays || (error instanceof PublicApiError && error.status >= 400 && error.status < 500);
      if (said || !(await this.wasForgotten())) throw error;
      left = { keptBalances: 0, giftsNotLinked: true };
    }
    forgetPurchase();
    return left;
  }

  /** Whether Adminium ended this person's session because their details are deleted. */
  private async wasForgotten(): Promise<boolean> {
    if (this.client.sessionEnded() === null) await this.me().catch(() => null);
    return this.client.sessionEnded() === "forgotten";
  }

  // ── changing a booking, signed in or by its link ──────────────────────────

  private async via(signedIn: boolean) {
    if (signedIn) {
      const r = await this.refs();
      return { client: this.client, cancel: r.cancel, move: r.move, pay: r.pay, google: r.google };
    }
    const r = await this.linkRefs();
    return { client: this.linkClient!, cancel: r.cancel, move: r.move, pay: r.pay, google: r.google };
  }

  async cancelBooking(id: unknown, signedIn: boolean): Promise<Row> {
    const v = await this.via(signedIn);
    return v.client.update<Row>(v.cancel!, String(id), { state: "cancelled" });
  }

  async moveBooking(id: unknown, startsAt: string, team: unknown, signedIn: boolean): Promise<Row> {
    const v = await this.via(signedIn);
    // Sent empty for "Anyone", so the engine picks again (BOOK-7).
    return v.client.update<Row>(v.move!, String(id), { starts_at: startsAt, team_id: team ?? null });
  }

  /**
   * A ref the visitor can read this row through: what a payment is started and asked after on. Signed in there are two reads,
   * by whether "Anyone" is said yet, so it is the one that answers for this row.
   */
  private async readable(id: unknown, signedIn: boolean): Promise<{ client: PublicClient; ref: string }> {
    if (!signedIn) return { client: this.linkClient!, ref: (await this.linkRefs()).read };
    const refs = (await this.refs()).myBookings;
    for (const ref of refs) {
      const found = await this.client.get<Row>(ref, String(id)).then(() => true, () => false);
      if (found) return { client: this.client, ref };
    }
    return { client: this.client, ref: refs[0]! };
  }

  /** The moment Pay is pressed: the usual minutes start (MON-5). */
  async startPaying(id: unknown, signedIn: boolean): Promise<string> {
    const v = await this.via(signedIn);
    await v.client.update<Row>(v.pay!, String(id), { pay_started: true });
    const on = await this.readable(id, signedIn);
    return (await on.client.payments.start(on.ref, String(id))).payUrl;
  }

  /** A deposit a card or a pack covered in full: nothing due, so it is booked with no payment (MON-3). */
  async nothingDue(id: unknown, signedIn: boolean): Promise<Row> {
    const v = await this.via(signedIn);
    return v.client.update<Row>(v.pay!, String(id), { state: "booked" });
  }

  async payState(id: unknown, signedIn: boolean) {
    const on = await this.readable(id, signedIn);
    return on.client.payments.state(on.ref, String(id));
  }

  async pressedGoogle(id: unknown, signedIn: boolean): Promise<void> {
    const v = await this.via(signedIn);
    await v.client.update(v.google!, String(id), { google_pressed: true }).catch(() => undefined);
  }

  /** Whether this install takes the early-start tick with an offer. */
  async takesOfferTick(signedIn: boolean): Promise<boolean> {
    try {
      const client = signedIn ? this.client : this.linkClient;
      if (client === null) return false;
      const config = await client.config();
      const ref = signedIn ? (await this.refs()).takeBooked : (await this.linkRefs()).takeBooked;
      return ref !== null && (config.refs[ref]?.writable ?? []).includes("early_start");
    } catch {
      return false;
    }
  }

  /** Taking an offer: with the early-start tick when ticked, through an entry that takes it. */
  async takeOffer(id: unknown, paying: boolean, signedIn: boolean, early = false): Promise<Row> {
    const client = signedIn ? this.client : this.linkClient!;
    const ref = signedIn ? ((paying ? (await this.refs()).takePaying : (await this.refs()).takeBooked) ?? "") : paying ? (await this.linkRefs()).takePaying : (await this.linkRefs()).takeBooked;
    const config = await client.config();
    return client.update<Row>(ref, String(id), { state: paying ? "paying" : "booked", ...boxesFor(config.refs[ref]?.writable ?? [], { early }) });
  }

  // ── reviews ───────────────────────────────────────────────────────────────

  /** The published reviews and their totals. Null while reviews are off. */
  async reviews(limit: number, offset = 0): Promise<ReviewPage | null> {
    try {
      const [totals, list] = await Promise.all([
        this.client.list<Row>("forms_review_totals", { limit: 100 }),
        // Sent as it is: the client reads a list that also says its `count` as one row (0.3.71).
        this.raw<{ data: Row[] }>(this.client, this.served.publishableKey, `/api/v1/public/records/forms_reviews?order=submitted_at.desc&limit=${String(limit)}&offset=${String(offset)}`),
      ]);
      // One row per service, and one for the whole app (no subject): only that one is the studio's total.
      const whole = totals.data.find((r) => (r["about_key"] ?? "") === "" && (r["about_table"] ?? "") === "");
      const sums = [5, 4, 3, 2, 1].map((n) => Number(whole?.[`c${String(n)}`] ?? 0));
      const count = Number(whole?.["count"] ?? 0);
      const sum = Number(whole?.["sum"] ?? 0);
      const seen = offset + list.data.length;
      return { count, average: count === 0 ? 0 : sum / count, bars: sums, list: list.data, next: seen < count && list.data.length > 0 ? seen : null };
    } catch (error) {
      if (error instanceof PublicApiError && (error.status === 404 || error.code === "PUBLIC_SWITCHED_OFF" || error.code === "PUBLIC_REF_NOT_FOUND")) return null;
      throw error;
    }
  }

  /** The studio's row of the Google reviews add-on, once its owner has set it up. Null otherwise. */
  async googlePlace(): Promise<Row | null> {
    if (!this.addOn("google-reviews")) return null;
    try {
      return (await this.client.list<Row>("google_reviews_places", { limit: 1 })).data[0] ?? null;
    } catch {
      return null;
    }
  }

  readReviewLink(token: string) {
    return this.raw<{ data: ReviewLink }>(this.client, this.served.publishableKey, "/api/v1/public/review-link", { method: "POST", body: JSON.stringify({ token }) }).then((r) => r.data);
  }

  async sendReviewLink(token: string, stars: number, body: string): Promise<ReviewSent> {
    return sentOf(await this.raw<TakenReply>(this.client, this.served.publishableKey, "/api/v1/public/review-link/take", { method: "POST", body: JSON.stringify({ token, stars, body: body.trim() === "" ? null : body.trim() }) }));
  }

  private reviewPath(ref: string, id: unknown) {
    return `/api/v1/public/records/${ref}/${encodeURIComponent(String(id))}/review`;
  }

  async reviewState(id: unknown, signedIn: boolean): Promise<{ open: boolean; reviewedAt: string | null; shownName: string } | null> {
    try {
      if (signedIn) {
        const refs = await this.refs();
        return (await this.raw<{ data: { open: boolean; reviewedAt: string | null; shownName: string } }>(this.client, this.served.publishableKey, this.reviewPath(refs.myBookings[0]!, id))).data;
      }
      const refs = await this.linkRefs();
      return (await this.raw<{ data: { open: boolean; reviewedAt: string | null; shownName: string } }>(this.linkClient!, this.served.publicKeys!["link"]!, this.reviewPath(refs.read, id))).data;
    } catch {
      return null;
    }
  }

  async sendReview(id: unknown, signedIn: boolean, stars: number, body: string): Promise<ReviewSent> {
    const payload = JSON.stringify({ stars, body: body.trim() === "" ? null : body.trim() });
    if (signedIn) {
      const refs = await this.refs();
      return sentOf(await this.raw<TakenReply>(this.client, this.served.publishableKey, this.reviewPath(refs.myBookings[0]!, id), { method: "POST", body: payload }));
    }
    const refs = await this.linkRefs();
    return sentOf(await this.raw<TakenReply>(this.linkClient!, this.served.publicKeys!["link"]!, this.reviewPath(refs.read, id), { method: "POST", body: payload }));
  }

  // ── gift cards and packs ──────────────────────────────────────────────────

  /** A sale's own values: the buyer, the retry key, and the legal texts' version where this install takes one. */
  private async saleValues(ref: string, buyer: Row, clientKey: string): Promise<Row> {
    const config = await this.client.config();
    const legal = await this.legalVersionFor("purchases", ref, config.refs[ref]?.writable ?? []);
    return { ...buyer, client_key: clientKey, ...(legal === null ? {} : { [legal.column]: legal.value }) };
  }

  async buyCard(line: Row, buyer: Row, clientKey: string): Promise<{ row: Row; payUrl: string | null }> {
    const refs = await this.refs();
    const made = await this.client.createTree<Row>(refs.buyCard!, { values: await this.saleValues(refs.buyCard!, buyer, clientKey), children: { purchase_lines: [{ values: line }] } });
    this.holdLink(made.link, this.saleClient);
    return { row: made.data, payUrl: made.payUrl };
  }

  async buyPack(packId: string, buyer: Row, clientKey: string): Promise<{ row: Row; payUrl: string | null }> {
    const refs = await this.refs();
    const made = await this.client.createTree<Row>(refs.buyPack!, { values: await this.saleValues(refs.buyPack!, buyer, clientKey), children: { purchase_lines: [{ values: { pack_id: packId } }] } });
    this.holdLink(made.link, this.saleClient);
    return { row: made.data, payUrl: made.payUrl };
  }

  private async purchaseRef(): Promise<{ client: PublicClient; ref: string } | null> {
    if (this.saleClient === null) return null;
    const config = await this.saleClient.config();
    const table = this.served.tables?.["purchases"] ?? `${PREFIX}purchases`;
    const ref = entriesOf(config, table).find(([, e]) => has(e, "read"))?.[0] ?? null;
    return ref === null ? null : { client: this.saleClient, ref };
  }

  async payPurchase(id: unknown): Promise<string> {
    const via = await this.purchaseRef();
    if (via === null) throw new PublicApiError("PUBLIC_REF_NOT_FOUND" as never, 404, "no way to pay this", undefined, {});
    return (await via.client.payments.start(via.ref, String(id))).payUrl;
  }

  /** How the sale's payment stands, through its own link. The sale's row wins: paid is paid. */
  async purchaseState(id: string): Promise<string | null> {
    const via = await this.purchaseRef();
    if (via === null) return null;
    const row = await via.client.get<Row>(via.ref, id).catch(() => null);
    if (row?.["state"] === "paid") return "paid";
    return (await via.client.payments.state(via.ref, id)).state;
  }

  // ── the waiting list ──────────────────────────────────────────────────────

  async joinList(values: { service_id: unknown; team_id: unknown; day: string; name: string; email: string; language: string }, clientKey: string): Promise<void> {
    const refs = await this.refs();
    if (refs.join === null) throw new PublicApiError("PUBLIC_SWITCHED_OFF" as never, 403, "no waiting list", undefined, {});
    await this.client.create(refs.join, { ...values, ...(values.team_id === null ? { team_id: undefined } : {}), client_key: clientKey });
  }

  // ── one booking, by its own link ──────────────────────────────────────────

  async openLink(token: string): Promise<"opened" | "unknown" | "closed"> {
    if (this.linkClient === null) return "unknown";
    return this.linkClient.openShared(token);
  }

  async linkBooking(): Promise<Row | null> {
    if (this.linkClient === null || this.linkClient.session() === null) return null;
    const refs = await this.linkRefs();
    const page = await this.linkClient.list<Row>(refs.read, { limit: 1 });
    return page.data[0] ?? null;
  }

  async linkCalendar(id: unknown): Promise<{ ics: string; google: string; outlook: string } | null> {
    if (this.linkClient === null) return null;
    const refs = await this.linkRefs();
    const key = this.served.publicKeys?.["link"] ?? "";
    try {
      const out = await this.raw<{ data: { ics: string; google: string; outlook: string } }>(this.linkClient, key, `/api/v1/public/records/${refs.read}/${encodeURIComponent(String(id))}/calendar`);
      return out.data;
    } catch {
      return null;
    }
  }
}

/**
 * What the customer pages use of a door: the real one above, or anything else that answers the same. A door that keeps
 * no legal texts of Adminium's (the demo) has no `rereadLegal`; one that serves no Landing pages may have no `pages`;
 * one with no customer surfaces to hear of has no `onSurfaceRefused` or `linkElsewhere`; one that counts no visits (the
 * demo) has no `seen` or `looked`, and no `client` for the visit banner, which then draws nothing; one with no
 * memberships has no `memberships`, and the pages show none; one with no members' door (the demo) has no
 * `hasMemberDoor`, and sells no members-only service; one that keeps no points has none of their calls.
 */
export type CustomerDoor = Partial<Pick<LumenDoor, "rereadLegal" | "pages" | "onSurfaceRefused" | "linkElsewhere" | "seen" | "looked" | "client" | "memberships" | "hasMemberDoor" | "pointsProgram" | "myPoints" | "pointsAct" | "priceVisit">> & Pick<
  LumenDoor,
  | "served" | "addOn" | "newKey" | "textsReady" | "book" | "holdsLink" | "holdsSale" | "days" | "times" | "packCovers" | "nothingDue"
  | "requestSignIn" | "verifySignIn" | "openSignInLink" | "mayForget" | "signedIn" | "signOut" | "me" | "setAskReviews"
  | "myBookings" | "myWaitlist" | "leaveList" | "held" | "stillPaying" | "forgetMe" | "cancelBooking" | "moveBooking" | "startPaying"
  | "payState" | "pressedGoogle" | "takeOffer" | "reviews" | "googlePlace" | "readReviewLink" | "sendReviewLink"
  | "reviewState" | "sendReview" | "buyCard" | "buyPack" | "payPurchase" | "purchaseState" | "joinList" | "openLink"
  | "linkBooking" | "linkCalendar" | "takesTick" | "takesOfferTick" | "withdrawState" | "withdraw" | "essentials"
>;
