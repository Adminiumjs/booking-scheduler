/**
 * The desk's door into Adminium: what the staff screens read and the writes
 * they make, whichever Adminium answers (the real one over the signed-in
 * person's session, or a test's stand-in). Screens never reach past it.
 *
 * Every figure the screens show is a column Adminium worked out: a booking's
 * price, what was paid and refunded, the free times, a clash. The door hands
 * rows back as the API answers them and adds no figure of its own.
 */
import type { ClientPoints } from "../points.ts";
import type { PreviewValues } from "@adminiumjs/skin-kit/preview";
import type { Id, Row } from "./wire.ts";

/** The app's tables, by the names the manifest gives them. */
export type Table =
  | "settings"
  | "points_rules"
  | "opening_hours"
  | "closures"
  | "categories"
  | "services"
  | "team"
  | "team_services"
  | "team_hours"
  | "time_off"
  | "customers"
  | "waitlist"
  | "bookings"
  | "payments"
  | "purchases"
  | "purchase_lines"
  | "purchase_refunds"
  | "messages"
  | "withdrawals"
  | "membership_plans"
  | "plan_services"
  | "memberships"
  | "membership_periods";

export type Action = "read" | "create" | "update" | "delete";

/** The person signed in: their name, and what the app's roles let them do. Screens ask `can`, never a role's name (§7). */
export interface Person {
  id: string | null;
  name: string;
  /** The app's roles they hold, by the manifest's key. */
  roles: string[];
  can(table: Table, action: Action): boolean;
}

/** Whether the app takes payments, and what this person may do with them. */
export interface StaffPayments {
  on: boolean;
  online: boolean;
  test: boolean;
  refund: boolean;
}

/** Forms & surveys' reviews of the studio; null without Forms, or for a role that reads none. */
export interface ReviewRows {
  reviews: Row[];
  totals: Row[];
  /** Why each waiting review waits, by its id, as Adminium kept it when it was taken; absent where it keeps none. */
  holds?: Record<string, ReviewHold>;
}

/** What the filter found in a review, as codes, and whether it may ever go on the site (Adminium 0.4.0-rc.5). */
export interface ReviewHold {
  reasons: string[];
  /** Never published: sent while the site showed no reviews. */
  private: "site-off" | "not-allowed" | null;
  /** How reviews went out when it was sent. */
  mode: "check" | "hold" | "open";
  /** Kept waiting for what the filter found ("publish at once, hold flagged ones"). */
  held: boolean;
}

export type ConnectionState = "connecting" | "connected" | "partial" | "reconnect" | "disconnecting" | "setup";

/** One outside account on a person's row, as Adminium's connected accounts answer it. */
export interface CalendarAccount {
  id: string;
  provider: string;
  providerName: string;
  state: ConnectionState;
  since: number;
  address: string | null;
  addressDiffers: boolean;
  grantEndsAt: number | null;
}

/** What the sync knows of a person's calendar. */
export interface CalendarSyncState {
  accountId: string;
  state: Exclude<ConnectionState, "setup">;
  address: string | null;
  demo: boolean;
  lastSyncedAt: number | null;
  /** While reconnecting: the moment the kept busy times are as of (cQ16). */
  busyAsOf: number | null;
  busyDropped: boolean;
  paused: string | null;
  readCalendars: string[] | null;
  countAllDay: boolean;
  detail: "first-name+initial" | "none";
  traits: { listsCalendars: boolean; allDayKnown: boolean; busyPush: boolean } | null;
  calendars: { id: string; name: string; primary: boolean; writable: boolean }[] | null;
}

/** A person's calendar part: their accounts, what may be done, and the sync's state. */
export interface PersonCalendar {
  accounts: CalendarAccount[];
  providers: { key: string; name: string }[];
  reach: "cannot-connect" | "poll-only" | "push";
  may: { connect: boolean; sendLink: boolean; copyLink: boolean; disconnect: boolean };
  sync: CalendarSyncState | null;
}

/** A booking that overlaps a busy time: the clipped overlap is what "Keep it" holds on to (SYN-6). */
export interface Clash {
  row: string;
  resource: string;
  overlapStart: number;
  overlapEnd: number;
  kept: boolean;
  /** The whole busy time it sits in, for the sentence "busy 9–11 AM"; the overlap alone when it could not be read. */
  block?: BusyBlock;
}

export interface BusyBlock {
  start: number;
  end: number;
}

/** The studio's listed websites and this app's screens a website may show. */
export interface EmbedFacts {
  origin: string;
  sites: string[];
  app: string;
  mount: string;
  path: string;
  modes: ("inline" | "button" | "floating")[];
  services: { value: string; label: string }[];
  query: string | null;
}

/** A pack or a gift card on a client's panel. */
export interface OfferLine {
  key: string;
  /** A reward: points swapped for something the client has not used yet. `sub` is its last day, `figure` empty. */
  kind: "pack" | "card" | "reward";
  title: string;
  sub: string;
  figure: string;
}

/** A membership's status, in Adminium's words (its record), and the actions its staff routes give. */
export type MemberStatus = "pending" | "trialing" | "active" | "past_due" | "lapsed" | "paused" | "cancelling" | "ended";
export type MemberAction = "pause" | "resume" | "cancel" | "undo-cancel" | "change" | "upgrade" | "desk-payment" | "cancel-now" | "move-price" | "end-trial";

/** One membership as Adminium keeps it: its record, never the app's mirror row. Moments are ISO strings. */
export interface MemberRecord {
  id: string;
  memberKey: string | null;
  customerKey: string;
  way: "provider" | "link" | "trial";
  provider: string | null;
  mode: "test" | "live";
  status: MemberStatus;
  planKey: string;
  nextPlanKey: string | null;
  priceAmount: string;
  currency: string;
  paidThrough: string | null;
  renewsOn: string | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
  pauseFrom: string | null;
  priceMoveFrom: string | null;
  needsLook: boolean;
  needsLookReason: string | null;
  signupOpen: boolean;
  /** Until when an open sign-up's page lasts; null when none is open or it lasts until used (absent before 0.4.0-rc.14). */
  signupExpiresAt?: string | null;
  /** When a past-due member's grace ends under the rule in force; null outside a grace (absent before 0.4.0-rc.14). */
  graceEndsAt?: string | null;
  createdAt: string;
  endedAt: string | null;
}

/** One period of a membership, newest first: a period of the plan, an upgrade's difference, or the joining fee. */
export interface MemberPeriod {
  id: string;
  kind: "period" | "difference" | "fee" | "trial";
  state: "open" | "due" | "paid" | "failed" | "refunded" | "disputed" | "void";
  amount: string;
  currency: string;
  startsAt: string;
  endsAt: string;
  /** The online payment it was paid by (what a refund gives back); null for one paid at the desk, or not paid. */
  attemptId: string | null;
  /** The app's own period row. */
  periodKey: string | null;
  /** The service that charged it; null for one paid by link or at the desk (absent before 0.4.0-rc.14, as are the two below). */
  provider?: string | null;
  /** The service's own words for its last failed charge; null once paid. */
  failureMessage?: string | null;
  /** When the member's bank opened a dispute on it. */
  disputedAt?: string | null;
}

/** A plan as Adminium reads it now. */
export interface MemberPlanLine {
  key: string;
  name: string;
  amount: string;
  currency: string;
  interval: string;
  intervalCount: number;
  active: boolean;
}

/** The member panel, as Adminium answers it to this person: their actions are the ones that apply now and that they may take. */
export interface MemberPanel {
  membership: MemberRecord;
  periods: MemberPeriod[];
  actions: MemberAction[];
  /** What cancel now offers back of the period running now; null when nothing was paid online for it. */
  unused: { periodId: string; amount: string } | null;
  plan: MemberPlanLine | null;
  /** The plans it may change to. */
  plans: MemberPlanLine[];
  mayRefund: boolean;
  /**
   * The newest dearer price offered that needs the member's yes, and when they accepted it (null: not yet); null when
   * none was offered (absent before Adminium 0.4.4).
   */
  priceOffer?: MemberPriceOffer | null;
  /** Whether a dearer price waits for the member's yes on this table: the switch, or a German shop (absent before 0.4.4). */
  priceConsent?: boolean;
}

/** A dearer price offered to one member, as the panel answers it. Moments are ISO strings. */
export interface MemberPriceOffer {
  amount: string;
  previous: string;
  currency: string;
  movesFrom: string;
  offeredAt: string;
  acceptedAt: string | null;
}

/** One action on one membership, as the panel's sheets send it. */
export type MemberActionInput =
  | { action: "pause" | "resume" | "cancel" | "undo-cancel" | "move-price" }
  | { action: "change" | "upgrade"; plan: string }
  | { action: "desk-payment"; periodId: string; way: "card" | "cash" | "bank-transfer"; reference: string | null; key: string }
  | { action: "cancel-now"; refund: string | null }
  | { action: "end-trial"; endsAt: string };

/** What an upgrade at once makes due now (until the running period's end), then each period's price. */
export interface UpgradePreview {
  amount: string;
  currency: string;
  /** The running period's end, the moment the next starts; null when no paid period runs (nothing is due now). */
  until: string | null;
  then: string;
}

/** The admin's memberships settings for this app, as Studio › Payments › Memberships keeps them. */
export interface MemberSettings {
  id: string;
  version: number;
  enabled: boolean;
  upgradesAtOnce: boolean;
  trialsOn: boolean;
  trialsNeedCard: boolean;
  trialCredits: boolean;
  failedRule: "lock" | "grace" | "provider" | null;
  graceDays: number | null;
  linkGraceDays: number | null;
  renewDaysBefore: number | null;
  ways: ("provider" | "link" | "trial")[];
}

/** What the desk reads of memberships: the app's own tables, and what Adminium tells this person of them. */
export interface MemberRows {
  /** Switched on in Studio; null when this desk cannot tell (it then shows what the tables hold). */
  on: boolean | null;
  plans: Row[];
  planServices: Row[];
  /** The app's member rows: Adminium's mirror of its record. */
  members: Row[];
  periods: Row[];
  /** Offers' packs (a paid period's classes), as the role reads them; empty without Offers. */
  vouchers: Row[];
  /** Offers' customer groups (a plan's member price); null when this person reads none. */
  groups: Row[] | null;
  /** The admin's settings; null for someone who may not read them (payments.manage or payments.view). */
  settings: MemberSettings | null;
  /** Whether this person manages payments in Adminium: the settings are theirs to change. */
  canManage: boolean;
  /** Adminium's "needs a look", by member row id: its reason code. Empty for someone who may not read the lists. */
  looks: Record<string, string>;
}

/** The gift cards and packs sold here and the refunds asked of any sale, for whoever may give money back. */
export interface SaleRows {
  purchases: Row[];
  lines: Row[];
  refunds: Row[];
  /** What Offers keeps of each card and pack sold, by the line that sold it; null where this person reads none. */
  cards: Row[] | null;
  packs: Row[] | null;
}

/** Everything the desk's screens read, at one moment. */
export interface DeskData {
  settings: Row | null;
  openingHours: Row[];
  closures: Row[];
  categories: Row[];
  services: Row[];
  team: Row[];
  teamServices: Row[];
  teamHours: Row[];
  timeOff: Row[];
  /** Only what this person's role reads: a specialist's own clients, by name and note. */
  customers: Row[];
  waitlist: Row[];
  bookings: Row[];
  /** Empty for a role that reads none. */
  payments: Row[];
  messages: Row[];
  /** "Cancel a contract", newest first. Empty for a role that reads none, and on an install from before it. */
  withdrawals: Row[];
  reviews: ReviewRows | null;
  /** Packs and gift cards by customer id, as the role reads Offers' tables; null without Offers or without the grant. */
  offers: Record<string, OfferLine[]> | null;
  /** Whether customers collect points, as the guest pages are told; null for a role that reads none, and before points. */
  pointsOn?: boolean | null;
  /** By team id. A person whose calendar cannot be read here has no entry. */
  calendars: Record<string, PersonCalendar>;
  /** Null when this Adminium or this app keeps no calendar sync. */
  clashes: Clash[] | null;
  /** Minutes of the last hour in which online booking was refused at its limit; null when the server cannot say. */
  capReached: number | null;
  /**
   * What this studio's legal texts still need, as Adminium keeps them (0.3.86, `GET /api/v1/legal/needs`, answered to
   * whoever may write them): absent where the desk reads them from the studio's own settings (the demo, a test).
   */
  legalNeeds?: LegalNeed[];
  /** Memberships; null (or absent, before them) for a role that reads no member rows. */
  members?: MemberRows | null;
  /** Null (or absent) for whoever may not refund a sale. */
  sales?: SaleRows | null;
}

/** One thing the studio's legal texts still need: a text, the business named on them, or the earlier texts copied in. */
export type LegalNeed = "legalNotice" | "privacy" | "terms" | "withdrawal" | "identity" | "import";

/** The desk's facts that are not rows. */
export interface DeskFacts {
  zone: string;
  currency: string;
  addOns: string[];
  connectionId: string | null;
}

/** A free time on one day. */
export interface Slot {
  time: string;
  state: "free" | "full";
  resource?: string | number;
}

/** One day of a strip. */
export interface DayCount {
  date: string;
  open: number;
  state: "open" | "full" | "closed";
  lastBookable?: true;
}

/** One online payment as Adminium's Payment panel shows it to this person. */
export interface PanelPayment {
  attemptId: string | null;
  amount: string;
  method: string;
  provider: string | null;
  test: boolean;
  paidOn: string;
  refundable: string;
  refundRefusal: string | null;
  /** Adminium's word for that refusal (`DISPUTED`, `FULLY_REFUNDED`, …). */
  refundRefusalCode?: string | null;
  /** Why the payment service did not make its last refund, in its words; null when it did, or none was asked. */
  refundFailed?: string | null;
}

export interface PaymentPanel {
  currency: string;
  total: string;
  due: string;
  paid: string;
  mayRefund: boolean;
  waiting: boolean;
  payments: PanelPayment[];
}

/** Money of a gift card's, a pack's or a membership's sale to give back. */
export interface SaleRefundInput {
  /** The purchase to cancel with it; null when it stays as it is. */
  cancel: Row | null;
  payment: Row;
  /** For `by-hand`: the payments it was taken in. */
  studio: Row[];
  amount: string;
  sends: "cancel" | "row" | "by-hand";
  reason: string;
  /** Given back in cash or on the studio's card reader, for `by-hand`. */
  method: "cash" | "card";
  key: string;
}

export interface NewBooking {
  service: Id;
  /** Null means Anyone: Adminium picks. */
  person: Id | null;
  startsAt: string;
  customer: { id: Id | null; name: string; email: string | null; phone: string | null; language?: string | null };
  /** Send a deposit link: the booking is held as being paid until it is paid or let go. */
  depositLink: boolean;
  /** Staff told the guest about the review e-mail, reading out its sentence: only then is a booking made here asked. */
  told?: boolean;
  /** A retry of the same press carries the same key, so it cannot book twice (cT18). */
  key: string;
}

export interface DeskDoor {
  who(): Person;
  facts(): DeskFacts;
  /** The server's clock, as epoch ms. */
  now(): number;
  /** Adminium's console actions this person holds (`payments.manage`, `connections.manage`). Empty when it cannot be read. */
  systemActions(): Promise<readonly string[]>;
  payments(): StaffPayments | null;
  /** Whether this person may publish, hide and reply to reviews. */
  moderates(): boolean;
  signOut?(): Promise<void>;
  load(): Promise<DeskData>;

  /**
   * Keeps the row the guest pages read the points program by (`points_rules`) as Offers' settings have it now. Offers
   * shows those on no public page, so the desk carries them over: when it opens, and every ten minutes while it is open.
   */
  carryPoints(): Promise<void>;
  /** A client's points by their e-mail address; null for somebody who collects none. */
  clientPoints(email: string): Promise<ClientPoints | null>;

  /** The free times of one day, by the staff rules. */
  slots(input: { service: Id; person: Id | null; day: string; exclude?: Id | null }): Promise<Slot[]>;
  /** A strip of days, by the staff rules. */
  days(input: { service: Id; person: Id | null; from: string; days: number; exclude?: Id | null }): Promise<DayCount[]>;
  /** A person's busy blocks, times only, for the days shown. */
  busy(team: Id, from: string, to: string): Promise<BusyBlock[]>;

  createBooking(input: NewBooking): Promise<Row>;
  /** A booking along its states, from the one the screen saw: a row that moved on since is refused. */
  moveBooking(booking: Row, to: string, values?: Record<string, unknown>): Promise<Row>;
  /** A booking's own columns that are not its state: its time, person or staff note. */
  saveBooking(booking: Row, values: Record<string, unknown>): Promise<Row>;
  panel(booking: Row): Promise<PaymentPanel | null>;
  /** Asks for a refund. The payment service may settle it later, or refuse it: the answer says which. */
  refund(input: { attemptId: string; amount: string; reason: string; note: string; key: string }): Promise<{ state: string; failureMessage: string | null }>;

  /** One sale's payments as Adminium's Payment panel shows them; null when it has none to show. */
  salePanel(kind: "purchase" | "period", id: Id): Promise<PaymentPanel | null>;
  /** Gives money of a sale back: `sends` says which way (`sales.ts`). The same press sent again gives it back once. */
  refundSale(input: SaleRefundInput): Promise<void>;

  createCustomer(values: { name: string; email: string | null; phone: string | null }): Promise<Row>;
  saveCustomer(customer: Row, values: Record<string, unknown>): Promise<Row>;
  createService(values: Record<string, unknown>): Promise<Row>;
  saveService(service: Row, values: Record<string, unknown>): Promise<Row>;
  addServicePerson(service: Id, team: Id): Promise<Row>;
  removeServicePerson(link: Row): Promise<void>;
  saveTeam(person: Row, values: Record<string, unknown>): Promise<Row>;
  addTimeOff(values: { team_id: Id; starts_at: string; ends_at: string; why: string | null }): Promise<Row>;
  removeTimeOff(row: Row): Promise<void>;
  /** An offer to a waiting guest: a booking that holds nothing until it is taken. `told`: as a new booking's (LEG-6). */
  offerTime(input: { entry: Row; person: Id; startsAt: string; key: string; told?: boolean }): Promise<Row>;
  closeWaiting(entry: Row): Promise<Row>;
  saveReview(review: Row, values: Record<string, unknown>): Promise<Row>;
  /** A review deleted for good, with one of the hide reasons: out of the totals, and its visit never reviewed again. */
  deleteReview(review: Row, reason: string): Promise<void>;
  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row>;
  /** A "Cancel a contract" linked to what it is about, or marked checked. What the customer typed is never written. */
  saveWithdrawal(row: Row, values: { booking_id?: Id | null; checked?: boolean; staff_note?: string | null }): Promise<Row>;
  addClosure(values: { from_date: string; to_date: string; name: string }): Promise<Row>;

  keepClash(clash: Clash): Promise<void>;
  syncNow(team: Id): Promise<void>;
  saveCalendarChoices(team: Id, choices: { readCalendars?: string[] | null; countAllDay?: boolean; detail?: "first-name+initial" | "none"; resume?: true }): Promise<void>;
  /** Where to send this person's browser to connect their own calendar. */
  connectCalendar(team: Id, addOn: string): Promise<string>;
  /** E-mails a connect link to the address on the row. */
  sendConnectLink(team: Id): Promise<string | null>;
  /** A connect link to copy: only for someone who may update the row (cQ12). */
  copyConnectLink(team: Id): Promise<string>;
  disconnectCalendar(team: Id, addOn: string): Promise<void>;
  /** A person's private feed link: shown only to the person whose address is on the row; null for anyone else (A5). */
  feedLink(team: Id): Promise<{ link: string | null; own: boolean } | null>;
  renewFeed(team: Id): Promise<{ link: string | null; own: boolean }>;
  /** "Your websites" and the snippet maker's screens: null for anyone without Adminium's privacy grant (EMB-12). */
  embeds(): Promise<EmbedFacts | null>;
  /** The guest pages beside this desk (`/apps/bookings[/<slug>]/customer/`), where Settings › Skin's Preview opens; null where it can't be told. */
  customerAddress?(): string | null;
  /**
   * The studio's own skin package the guest pages wear, by its name, read as a guest's page reads it; null for none.
   * `server` when the server's admin chose it for every install (the served skin entry's `set: "server"`).
   */
  skinPackage?(): Promise<{ name: string; server: boolean } | null>;
  /** The member panel of one member row, as Adminium answers this person; null when it has none they may see. */
  memberPanel?(member: Row): Promise<MemberPanel | null>;
  /** One action on a membership (Adminium's id), by its staff route; a refusal is an ApiError with its reason. */
  memberAction?(id: string, input: MemberActionInput): Promise<void>;
  /** What an upgrade at once to a plan would make due now, read before it is confirmed; a refusal is an ApiError. */
  memberPreview?(id: string, plan: string): Promise<UpgradePreview>;
  /** The admin's memberships settings changed, from the version read (a stale one is refused). */
  saveMemberSettings?(settings: MemberSettings, change: Partial<Omit<MemberSettings, "id" | "version">>): Promise<MemberSettings>;
  createPlan?(values: Record<string, unknown>): Promise<Row>;
  savePlan?(plan: Row, values: Record<string, unknown>): Promise<Row>;
  addPlanService?(plan: Id, service: Id): Promise<Row>;
  removePlanService?(link: Row): Promise<void>;
  /** The demo only: its own guest side shows the unsaved skin, in the page, with "Make it live" saving it here. */
  previewHere?(values: PreviewValues, makeLive: () => Promise<boolean>): void;
}
