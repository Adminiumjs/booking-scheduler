/**
 * Lumen Studio's tables, as the manifest asks Adminium to make them
 * (plan 78 §6, as ruled in §0.2).
 *
 * Who decides each column:
 *   Adminium  a copy, a formula, a total, a stamp, a running number, the
 *             booking guard;
 *   staff     through a role's lists (`roles.ts`);
 *   the guest through a public door's `writable` (`public.ts`);
 *   the sync  `calendar_busy` alone: written by the engine, closed to every role.
 *
 * What a booking is:
 *   - it takes a person for its own minutes plus the service's buffer. Two
 *     counted bookings of one person never overlap, and neither touches their
 *     time off or their calendar's busy times. A no-show frees its time (cQ5);
 *   - its price, how it is paid and its deposit are copied when it is made and
 *     never follow a later change of the price list (MON-2);
 *   - an offer to someone on the waiting list is a booking that does not hold
 *     the time yet (`offered`), opened by that booking's own link. "Book it" is
 *     a move, judged like a new booking by `placedFrom` (the shape T12 settled:
 *     ACC-4 over MOD-8's third key);
 *   - a late cancel is a customer's only, and is the flag `late_cancel`. The
 *     formula `gives_back` turns 1 on a free cancel or a time let go, and the
 *     pack use's reverse watches it, so a late cancel or a no-show keeps the
 *     use (MON-10, cQ31).
 */
import { withdrawalsTable } from "@adminiumjs/legal-kit/manifest";

import { GIFT_MESSAGE_MAX, NAME_MAX } from "../limits.ts";
import { EMAIL_EN } from "./email-en.ts";
import { MEMBER_EN } from "./email-members.ts";
import { isMemberKind, KINDS, TEXT_NAMES } from "./outbox.ts";
import { CALENDAR_ADD_ONS } from "./add-ons.ts";
import { l, type Labels } from "./labels.ts";

type Tone = "pos" | "warn" | "danger" | "info" | "neutral" | "accent";

export interface Column {
  ref: string;
  type: "int" | "text" | "decimal" | "money" | "bool" | "enum" | "date" | "timestamptz" | "fk" | "json";
  role?: "pk" | "created_at";
  semantic?: "name" | "email" | "image" | "money";
  nullable?: true;
  enum?: string[];
  references?: string;
  default?: string | number | boolean | Record<string, unknown>;
  maxLength?: number;
  unique?: true;
  index?: true;
  /** Kept off the dashboard's own forms and lists: Adminium's to work out, nobody's to read there. */
  hidden?: true;
  scale?: number | "currency";
  rules?: Record<string, unknown>;
  label?: Labels | Record<string, string>;
}

export interface Table {
  ref: string;
  label: Labels | Record<string, string>;
  labelPlural: Labels | Record<string, string>;
  keyField?: string;
  private?: true;
  unique?: string[][];
  states?: Record<string, unknown>;
  booking?: Record<string, unknown>;
  adjust?: Record<string, unknown>;
  postings?: Record<string, unknown>[];
  review?: Record<string, unknown>;
  belongs?: Record<string, unknown>[];
  connectedAccounts?: Record<string, unknown>;
  indexes?: string[][];
  keep?: { law: "tax" | "health" | "contract" | "safety" };
  columns: Column[];
}

const KEPT_FOR_TAX = { law: "tax" } as const;

// ── column makers ───────────────────────────────────────────────────────────

const id: Column = { ref: "id", type: "int", role: "pk" };
const opt = { nullable: true } as const;

function text(ref: string, maxLength: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "text", maxLength, label: l(label), ...more };
}
function int(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "int", label: l(label), ...more };
}
function bool(ref: string, label: string, value: boolean): Column {
  return { ref, type: "bool", default: value, label: l(label) };
}
function fk(ref: string, references: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "fk", references, label: l(label), ...more };
}
function date(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "date", label: l(label), ...more };
}
function at(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "timestamptz", label: l(label), ...more };
}
/** A price somebody types. */
function price(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale: "currency", label: l(label), ...more };
}
/** Money Adminium works out: empty until it has what it needs. */
function money(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label), rules };
}
/** Money somebody else decides (an add-on's answer, a payment's balance). */
function amount(ref: string, label: string): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label) };
}
/** An enum, each value labelled, with tones where a list shows it as a chip. */
function choice(ref: string, label: string, values: Record<string, string>, more: Partial<Column> & { tones?: Record<string, Tone> } = {}): Column {
  const { tones, rules, ...rest } = more;
  return {
    ref,
    type: "enum",
    enum: Object.keys(values),
    label: l(label),
    ...rest,
    rules: {
      ...rules,
      enumLabels: {
        labels: Object.fromEntries(Object.entries(values).map(([value, word]) => [value, l(word)])),
        ...(tones === undefined ? {} : { tones }),
      },
    },
  };
}
/** A time of day, as the booking rule reads it. */
const hhmm = (ref: string, label: string, more: Partial<Column> = {}): Column => text(ref, 5, label, more);
/** A row of an add-on's table: no database link, because the add-on may be away. */
function addOnLink(ref: string, addOn: string, table: string, label: string): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules: { addOnLink: { addOn, table } } };
}
/** A copy taken once, when the link is set, and kept as it was. */
const frozen = (via: string, from: string) => ({ copy: { via, from, mode: "always" } });
const stamp = (set: unknown, on: unknown) => ({ stamp: { set, on } });
const onState = (column: string, ...values: string[]) => ({ column, values });
export const setting = (column: string) => ({ table: "settings", column });
const c0 = (column: string) => ({ coalesce: [column, 0] });
/**
 * A sum whose row has no tax rate of its own, said as the books read it: an empty rate (nothing divided by nothing) and
 * no tax beside it. Without these two, Adminium asks the owner whether everything sold here has one rate, and on "no"
 * sends nothing at all: visits go at their service's rate, and packs and memberships at the one their line is matched with.
 */
const noRateOfItsOwn = (): Column[] => [
  { ref: "books_rate", type: "decimal", scale: 3, nullable: true, hidden: true, label: l("Tax rate (%)"), rules: { formula: { div: [0, 0] } } },
  { ...money("books_tax", "Tax for the books", { formula: { mul: [0, 0] } }), hidden: true },
];
/** A formula's way of writing nothing: a division by zero is empty. */
const NOTHING = { div: [1, 0] };
/** Booked, and neither made nor moved inside the last day: its own mail was the reminder (cQ11, FIL-8). */
const REMINDS = [
  { eq: ["state", "booked"] },
  { gte: [{ coalesce: [{ hoursBetween: ["time_set_at", "remind_at"] }, -1] }, 0] },
  { gte: [{ coalesce: [{ hoursBetween: ["time_set_at", "starts_at"] }, 0] }, 24] },
  { gte: [{ coalesce: [{ hoursBetween: ["booked_at", "remind_at"] }, -1] }, 0] },
  { gte: [{ coalesce: [{ hoursBetween: ["booked_at", "starts_at"] }, 0] }, 24] },
];
/**
 * Whether a visit is asked for a review (`bookings.review_ask`), and may be reviewed: arrived or done, and the guest was
 * told about the review e-mail. A booking made on a guest page was (the booking form says so, with its box); one made by
 * staff only when they ticked "Told them about the review e-mail" (LEG-6). A booking from before 0.2.11 has no
 * `made_from`: it counts as made online when a guest page's door made it (only a door writes `door`). Nested, since a
 * formula has no "not", and the state inside it, since the review word's `when` reads one path.
 */
const REVIEW_ASK = {
  if: [
    { or: [{ eq: ["state", "arrived"] }, { eq: ["state", "done"] }] },
    {
      if: [
        { or: [{ eq: ["made_from", "online"] }, { eq: ["told_reviews", true] }] },
        1,
        { if: [{ isNull: "made_from" }, { if: [{ isNull: "door" }, 0, 1] }, 0] },
      ],
    },
    0,
  ],
};
// ── points, kept by Offers & gift cards ─────────────────────────────────────
//
// A visit hands its points over once it is done, and only while the studio's points are on: as the program's row said
// when it was booked (`points_on`), or, for one booked before they were on, when it is done (`points_later`, written by
// the rule in `automations.ts`). Until then nothing is handed over at all:
// an Offers from before it kept points refuses every row that names them, and "Done" must never wait for an add-on.
// A visit booked since Offers takes the rate it was booked at (`points_rated`) hands that over too.

/** 1 once the visit is done and an Offers that keeps points is there; empty otherwise. */
const POINTS_DUE = { if: [{ and: [{ eq: ["state", "done"] }, { or: [{ eq: ["points_on", 1] }, { eq: ["points_later", 1] }] }, { isNull: "points_rated" }] }, 1, NOTHING] };
/** The same for a visit that keeps the rate it was booked at: one of the two is set, never both. */
const POINTS_DUE_RATED = { if: [{ and: [{ eq: ["state", "done"] }, { eq: ["points_on", 1] }, { eq: ["points_rated", 1] }] }, 1, NOTHING] };
/**
 * What went back of a payment, once. Of a payment TAKEN ONLINE Adminium keeps two figures of the same money: a row for each
 * refund made here (`refund_rows`, from the moment it is asked) and `refunded`, all that is done, those rows too and what
 * the payment service or the customer's bank gave back. So the larger of the two is what went back, never their sum. (While
 * a refund made here is on its way and another was made at the service, the smaller one is missing until the first is done.)
 * Of any other payment Adminium writes neither: both are typed, two refunds and not one, and they are added up.
 *
 * Taken online is told by the two marks Adminium sets as it takes one: the payment's reference, which nobody else may write
 * or change, and the service (a payment noted at the desk has a reference too, and no service). Never by the method: that is
 * a word anybody who writes payments may choose, and change.
 */
const NOT_TAKEN_ONLINE = { or: [{ isNull: "payment_ref" }, { isNull: "provider" }] };
const WENT_BACK = { if: [NOT_TAKEN_ONLINE, { add: [c0("refunded"), c0("refund_rows")] }, { max: [c0("refunded"), c0("refund_rows")] }] };
/** Of that, what no refund row says: made on the service's own pages, taken by the customer's bank, or typed on a payment not taken online. */
const WENT_ELSEWHERE = { if: [NOT_TAKEN_ONLINE, c0("refunded"), { max: [0, { sub: [c0("refunded"), c0("refund_rows")] }] }] };
/** What the visit's points are counted from: what it came to after codes, packs and member prices, less what went back. */
const POINTS_BASE = { max: [0, { sub: [c0("net_price"), c0("refunded")] }] };

/** The outbox's kinds, by the words the desk and the console show them in. */
const MESSAGE_KINDS: Record<string, string> = { ...Object.fromEntries(KINDS.map((kind) => [kind, isMemberKind(kind) ? MEMBER_EN.names[kind] : EMAIL_EN.names[kind]])), ...TEXT_NAMES };
/** A booking of a members-only service, as it was when booked: one made before a service could be members-only has none, and is not one. */
const MEMBERS_SERVICE = { eq: ["service_members", true] };
const MEMBERS_SERVICE_NOT = { or: [{ isNull: "service_members" }, { eq: ["service_members", false] }] };
/** The deposit or the whole price, by how the service is paid, less what a code or a pack covered. */
const ASKED = {
  max: [0, { sub: [{ if: [{ eq: ["pay_mode", "full"] }, c0("price"), { if: [{ eq: ["pay_mode", "deposit"] }, c0("deposit"), 0] }] }, c0("discount")] }],
};

// ── the words the tables share ──────────────────────────────────────────────

export const LANGUAGES: Record<string, string> = {
  "en-US": "English",
  "de-DE": "Deutsch",
  "fr-FR": "Français",
  "da-DK": "Dansk",
  "cs-CZ": "Čeština",
  "ar-EG": "العربية",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

function language(ref: string): Column {
  return {
    ref,
    type: "text",
    maxLength: 16,
    nullable: true,
    label: l("Language"),
    rules: { options: { values: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) } },
  };
}

const WEEKDAYS = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
const weekday = (more: Partial<Column> = {}): Column => choice("weekday", "Day", WEEKDAYS, more);

export const BOOKING_STATES: Record<string, string> = {
  offered: "Offered",
  paying: "Being paid",
  booked: "Booked",
  arrived: "Arrived",
  done: "Done",
  no_show: "No-show",
  cancelled: "Cancelled",
  lapsed: "Let go",
};
/** The states that hold a person's time (cQ5: a no-show frees it). */
export const HOLDS_TIME = ["paying", "booked", "arrived", "done"];
/** What a signed-in customer's limit of upcoming bookings counts (cQ4). */
export const OPEN_STATES = ["booked", "paying"];

export const PAY_MODES: Record<string, string> = { none: "At the studio", deposit: "Deposit online", full: "In full online" };
/** How a new review goes out, in the engine's three words (`review.publish.mode`). */
export const PUBLISH_MODES: Record<string, string> = { check: "Check each one first", hold: "Publish at once, hold flagged ones", open: "Publish at once, no filter" };
export const CHANNELS: Record<string, string> = { page: "Booking page", embed: "Your website", desk: "Front desk" };

/** The line every calendar entry carries (cQ9). */
const CALENDAR_NOTICE = {
  "en-US": "Declining in your calendar does not cancel. Use your booking link.",
  "de-DE": "Eine Absage im Kalender storniert den Termin nicht. Nutzen Sie Ihren Buchungslink.",
  "fr-FR": "Refuser dans votre agenda n'annule pas le rendez-vous. Utilisez votre lien de réservation.",
  "da-DK": "Et afslag i din kalender aflyser ikke besøget. Brug dit bookinglink.",
  "cs-CZ": "Odmítnutí v kalendáři návštěvu nezruší. Použijte odkaz na svou rezervaci.",
  "ar-EG": "الرفض في التقويم لا يلغي الموعد. استخدم رابط حجزك.",
  "zh-CN": "在日历中拒绝不会取消预约。请使用您的预约链接。",
  "zh-TW": "在行事曆中拒絕不會取消預約。請使用您的預約連結。",
};

/** Who may undo a step taken by mistake: never a specialist (`roles.ts`). */
const DESK = ["owner", "front-desk"];

// ── a booking's life ────────────────────────────────────────────────────────

const BOOKING_LIFE = {
  column: "state",
  initial: "booked",
  starts: ["paying", "offered"],
  strict: true,
  // The door must fit how the service is paid (MON-4). Here, not as a door's `agrees`: those also bind every staff create.
  create: { requires: { where: [{ column: "door_fits", eq: 1 }] } },
  moves: {
    // An offer: taken as it is when nothing is due, or through paying when the service asks for money.
    offered: [
      { to: "booked", requires: { where: [{ column: "pay_due", lte: 0 }] } },
      { to: "paying", requires: { where: [{ column: "pay_due", gt: 0 }] } },
      "lapsed",
    ],
    // The payment moves it to booked; so does a card or a pack that left nothing due (MON-3). No cancel while paying.
    paying: [{ to: "booked", requires: { where: [{ column: "pay_due", lte: 0 }] } }, { to: "lapsed", requires: { noPaymentInFlight: true } }],
    booked: [
      // Only on the visit's own day.
      { to: "arrived", requires: { time: { after: { column: "starts_at", time: "00:00" }, before: { column: "starts_at", time: "00:00", plus: { days: 1 } } } } },
      { to: "no_show", requires: { time: { after: { column: "starts_at" } } } },
      // Whoever cancels says so in the same write: the guest's door writes "customer", the desk "studio". Not a stamp: the
      // late rule below is decided before stamps are written, and would read it empty.
      { to: "cancelled", requires: { where: [{ column: "cancelled_by", isNull: false }] } },
    ],
    arrived: ["done", { to: "booked", roles: DESK, undo: true }],
    done: [{ to: "arrived", roles: DESK, undo: true }],
    no_show: [{ to: "booked", roles: DESK, undo: true }],
    cancelled: [],
    lapsed: [],
  },
  // A customer's cancel inside the window is late; the studio's never is (MON-9).
  late: [
    {
      to: "cancelled",
      from: ["booked"],
      moment: { column: "starts_at" },
      within: { hours: setting("cancel_hours") },
      mode: "flag",
      flag: "late_cancel",
      where: [{ column: "cancelled_by", eq: "customer" }],
    },
  ],
  timed: [
    // Not paid in time: the usual minutes once Pay is pressed, else the longer hold every move to paying is stamped with (R5).
    // So no row can sit in paying with no moment to let it go.
    { from: "paying", to: "lapsed", at: { column: "pay_until", or: [{ column: "link_until" }] }, set: { lapsed_by: "time" }, waitsForPayment: true },
    // An offer nobody took.
    { from: "offered", to: "lapsed", at: { column: "offer_until" }, set: { lapsed_by: "time" } },
  ],
  // The waiting-list row follows its offer: booked when it is taken, waiting again when it lapses.
  effects: [
    { on: { to: "booked" }, via: "waitlist_id", set: { state: "booked" } },
    { on: { to: "lapsed" }, via: "waitlist_id", set: { state: "waiting" } },
  ],
  lock: {
    when: ["cancelled", "lapsed"],
    except: ["link_stopped", "staff_note", "cancel_reason"],
  },
  children: {
    booking_codes: { via: "booking_id", lock: true },
  },
};

const WAITLIST_LIFE = {
  column: "state",
  initial: "waiting",
  strict: true,
  moves: {
    waiting: ["offered", "closed"],
    // An offer is withdrawn first (it lapses, and this row is waiting again); only then is the entry closed.
    offered: ["booked", "waiting"],
    booked: ["closed"],
    closed: [],
  },
  // The desk's offer is a new booking on this row, and moves it.
  children: { bookings: { via: "waitlist_id", createIn: ["waiting"], moveOnCreate: "offered" } },
};

/** Said where somebody writes "Cash" or "Card" on the refund of an online payment. */
const NOT_BY_HAND = {
  "en-US": "This was paid online and goes back the same way. Leave “Given back as” empty.",
  "de-DE": "Das wurde online bezahlt und geht auf demselben Weg zurück. Lassen Sie „Zurückgegeben als“ leer.",
  "fr-FR": "Ceci a été payé en ligne et repart par le même moyen. Laissez « Rendu en » vide.",
  "da-DK": "Det blev betalt online og går tilbage samme vej. Lad ”Givet tilbage som” være tomt.",
  "cs-CZ": "Bylo to zaplaceno online a vrátí se stejnou cestou. Pole „Vráceno jako“ nechte prázdné.",
  "ar-EG": "دُفع هذا عبر الإنترنت ويعود بالطريقة نفسها. اترك «طريقة الإرجاع» فارغًا.",
  "zh-CN": "这笔款项是在线支付的，会原路退回。请将“退还方式”留空。",
  "zh-TW": "這筆款項是線上支付的，會原路退回。請將「退還方式」留空。",
};

/** Why money of a sale or a membership goes back, as the desk asks it. */
export const REFUND_REASONS = { mistake: "Our mistake", goodwill: "Goodwill", twice: "Paid twice", other: "Other" };

const PURCHASE_LIFE = {
  column: "state",
  initial: "paying",
  strict: true,
  moves: {
    paying: [{ to: "paid", requires: { where: [{ column: "due", lte: 0 }] } }, { to: "lapsed", requires: { noPaymentInFlight: true } }],
    paid: [{ to: "cancelled", roles: ["owner", "refunds"] }],
    cancelled: [],
    lapsed: [],
  },
  timed: [{ from: "paying", to: "lapsed", at: { column: "pay_until" }, waitsForPayment: true }],
  lock: { when: ["cancelled", "lapsed"], except: ["staff_note"] },
  children: {
    purchase_lines: { via: "purchase_id", lock: true },
  },
};

// ── the legal duties ─────────────────────────────────────────
// Product research, not legal advice (`workplan/84-research/F-law-per-app.md`). The texts are the studio's own: the app
// writes no legal prose of its own beyond the statutory model form and the locked lines (`../legal/texts.ts`).

/** A text with no length bound: a legal page. */
const page = (ref: string, label: string): Column => ({ ref, type: "text", nullable: true, label: l(label), rules: { personal: false } });

/**
 * The studio's own legal pages, as 0.2.2 kept them in its settings. From Adminium 0.3.86 the texts are kept by Adminium
 * for each install (Studio › Legal texts, `legal` in `build.ts`): an update copies these four into the install's version
 * 1, once, and the pages keep reading them only while Adminium has no text of that kind (the privacy notice and the
 * terms fall back to the app's own words after that, so they stay readable). Kept as columns, never written by the app.
 */
const LEGAL_SETTINGS: Column[] = [page("legal_notice", "Legal notice"), page("privacy", "Privacy notice"), page("terms", "Terms"), page("withdrawal_info", "Withdrawal information")];

/**
 * The legal texts a booking or a purchase was made under (Adminium 0.3.86, `legalVersion`; on a booking from 0.3.87,
 * which keeps the state the desk saw through the rule's check, so its undo moves and "moved on since" checks hold): the
 * version the page showed,
 * kept as Adminium's id of it and written once, only the install's newest (or the one it replaced within two hours);
 * when the customer accepted it, stamped by Adminium; and whether the page sent none (an install's page from before),
 * so the newest was taken for it. Staff, rules and imports take the newest, with no acceptance time. The confirmations
 * print that version's texts (`{{booking.legal.*}}`, `{{purchase.legal.*}}`), never a text published since.
 */
export const LEGAL_VERSION_COLUMNS = ["legal_version", "terms_accepted_at", "legal_assumed"] as const;
const legalVersion = (): Column[] => [
  { ref: "legal_version", type: "text", maxLength: 30, nullable: true, label: l("Legal texts version"), rules: { legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } },
  at("terms_accepted_at", "Terms accepted", opt),
  { ref: "legal_assumed", type: "bool", nullable: true, label: l("Legal texts version assumed") },
];

/** The withdrawal period, in hours (14 days). */
export const WITHDRAWAL_HOURS = 14 * 24;
/** Leisure on a set date, as the booking froze it: `leisure` is empty on a booking made before 0.2.2, which reads as "no". */
const LEISURE = { eq: ["leisure", true] } as const;
/** Less than the withdrawal period between two moments of the row (an empty span, a stop before its start, is not). */
const within14 = (from: string, to: string) => ({ lt: [{ coalesce: [{ hoursBetween: [from, to] }, WITHDRAWAL_HOURS] }, WITHDRAWAL_HOURS] });

/**
 * What a booking carries for the law:
 *   - `leisure`: the service's word, frozen when it is made;
 *   - the early-start tick, decided by Adminium: a booking made online (`door`), not leisure, for a visit less than 14 days
 *     after it is made. Then the tick is required, and a write without it is refused on the tick's own column
 *     (`requiredWhen`). It is judged by the visit's time when booked (`booked_for`), so a later move never asks again,
 *     and a booking made before 0.2.2 never asks at all. An offer from the waiting list asks for it when it is taken, while its visit may be less than 14 days
 *     after the take (its last moment to take is `offer_until`, so never too few are asked). A visit from a pack bought
 *     less than 14 days before it asks for the tick too; a booking cannot
 *     read who bought what (its customer link is one a stranger may type, and a pack's sale is Offers'), so the page asks
 *     for that one from the signed-in customer's own `pack_bought_at`, and a non-leisure one is held here anyway (a visit
 *     less than 14 days after the pack's purchase is less than 14 days after the booking too);
 *   - the express-start record: the tick and the moment Adminium received it, never typed;
 *   - for the e-mails: which withdrawal words the confirmation carries (one or the other, never both);
 *   - for the desk: a deposit kept for a late cancel inside the 14 days, not leisure, is likely owed back.
 */
const BOOKING_LEGAL: Column[] = [
  ...legalVersion(),
  { ref: "leisure", type: "bool", nullable: true, label: l("Leisure on a set date"), rules: frozen("service_id", "leisure") },
  // Only ever ticked: the doors take `true` and nothing else. Required where Adminium says (`early_start_needed`): a write
  // without it is refused on this column, so the page says so on the tick.
  { ref: "early_start", type: "bool", nullable: true, label: l("Asked to start within the withdrawal period"), rules: { requiredWhen: { column: "early_start_needed", in: [1] } } },
  // The visit's time when the booking was made, kept as it was: what the tick is judged by, so a later move never asks
  // again of a booking already made. Empty on a booking made before 0.2.2, which is never asked.
  at("booked_for", "Visit time when booked", { ...opt, rules: stamp({ moment: { column: "starts_at" } }, "create") }),
  at("early_start_at", "Early start asked at", { ...opt, rules: { stamp: { set: "now", on: onStateBool("early_start"), strict: true } } }),
  {
    ref: "early_start_needed",
    type: "int",
    nullable: true,
    label: l("Early-start tick needed"),
    rules: {
      formula: {
        if: [
          // Made before 0.2.2, or an offer not taken yet: nothing to ask (an offer is asked when it is taken).
          { or: [{ isNull: "booked_for" }, { eq: ["state", "offered"] }] },
          0,
          {
            if: [
              // The desk's own bookings: no door, no tick. Its offers from the waiting list: when they are taken.
              { isNull: "door" },
              { if: [{ isNull: "waitlist_id" }, 0, { if: [LEISURE, 0, { if: [within14("offer_until", "booked_for"), 1, 0] }] }] },
              { if: [LEISURE, 0, { if: [within14("made_at", "booked_for"), 1, 0] }] },
            ],
          },
        ],
      },
    },
  },
  // For the e-mails: 1 or empty, so a block shows on one and not the other. A leisure visit with the tick is one paid
  // from a pack still inside its own 14 days: the pack's right is what the mail says, never "no right" beside the tick.
  { ref: "no_withdrawal", type: "int", nullable: true, label: l("No right of withdrawal (for the e-mails)"), rules: { formula: { if: [{ and: [LEISURE, { isNull: "early_start" }] }, 1, NOTHING] } } },
  { ref: "withdrawal_right", type: "int", nullable: true, label: l("Right of withdrawal (for the e-mails)"), rules: { formula: { if: [{ and: [LEISURE, { isNull: "early_start" }] }, NOTHING, 1] } } },
  // 1 for a booking that came from the waiting list (an offer taken online), else 0: what a formula can count with.
  { ref: "shown_from_list", type: "int", nullable: true, label: l("From the waiting list", "table:bookings.shown_from_list"), rules: { formula: { if: [{ isNull: "waitlist_id" }, 0, 1] } } },
  {
    ref: "owed_back",
    type: "int",
    nullable: true,
    label: l("Deposit likely owed back"),
    rules: {
      formula: {
        if: [
          {
            and: [
              { eq: ["state", "cancelled"] },
              // Made online: through a booking door, or an offer taken from the waiting list. Never a desk booking.
              { or: [{ eq: ["door", "at_studio"] }, { eq: ["door", "with_money"] }, { eq: ["door", "deposits_off"] }, { eq: ["door", "member"] }, { eq: ["shown_from_list", 1] }] },
              { eq: ["late_cancel", true] },
              { eq: ["cancelled_by", "customer"] },
              { gt: [c0("paid"), 0] },
              within14("made_at", "cancelled_at"),
            ],
          },
          { if: [LEISURE, 0, 1] },
          0,
        ],
      },
    },
  },
];

/**
 * "Cancel a contract" (§ 356a BGB), as legal-kit builds it (`withdrawalsTable`): what the person typed, as typed, and when
 * Adminium received it; at most 8 digits in the number and 6 in "which part", so a receipt sent to any address never
 * quotes a phone number. NO LOOKUP of a booking or a purchase: every declaration gets the same answer and the same
 * receipt, and staff link it to what it is about on Today and mark it checked. No booking, purchase or membership row
 * is written from here. Bookings' own: the words for what is cancelled (a booking or a purchase, not an order), and the
 * three links staff set in the kit's one place (`booking_id`, `purchase_id`, `membership_id`: a membership withdrawn
 * from within its 14 days), with the studio's note kept personal.
 */
const WITHDRAWALS: Table = (() => {
  const kit = withdrawalsTable({
    orders: null,
    labels: { orderRef: l("Booking or order number, as typed"), all: l("The whole booking or purchase"), some: l("Part of it"), which: l("Which part, as typed") },
  }) as unknown as Table;
  const columns = kit.columns.flatMap((column): Column[] => {
    if (column.ref === "checked") return [fk("booking_id", "bookings", "Booking", opt), fk("purchase_id", "purchases", "Purchase", opt), fk("membership_id", "memberships", "Membership", opt), column];
    if (column.ref === "staff_note") return [{ ...column, label: l("Note for the studio"), rules: { personal: true } }];
    if (column.ref === "order_ref") return [{ ...column, label: l("Booking or order number, as typed") }];
    if (column.ref === "scope") return [{ ...column, label: l("What is cancelled") }];
    return [column];
  });
  return { ...kit, label: l("Cancellation"), labelPlural: l("Cancellations"), columns };
})();

/** Every face a skin may offer, by the theme layer's id (`src/customer/skins/looks.ts`): which a skin allows is the page's to check. */
const FACE_CHOICES: Record<string, string> = {
  manrope: "Manrope",
  system: "The device's own",
  serif: "Serif",
  rounded: "Rounded",
  nunito: "Nunito",
  pacifico: "Pacifico",
  fraunces: "Fraunces",
  "libre-franklin": "Libre Franklin",
  "instrument-serif": "Instrument Serif",
  figtree: "Figtree",
};

/**
 * The owner's theme over the chosen skin (the desk's Settings › Skin; `src/customer/theme.ts` reads them), each empty
 * until set, so the skin decides and nothing a guest sees changes on an update. The colours are `#rrggbb`, a light
 * value and an optional dark one, each held to AA by the page against the worn skin's own text before it is drawn; a
 * value that is no colour is no colour. The faces come from the worn skin's own list only, never a script face as
 * text; the corners are square, soft or round. The home page's five sections in the owner's order, a hidden one
 * marked with a `-` (`hero,services,-team,visit,reviews`). The announcement: one line of plain text above the header
 * on every page (never in a frame), shown while written unless switched off, with an optional link (one of the
 * studio's pages by name, `gift-cards`, or an `https:` or `mailto:` address, checked before it is drawn) and the
 * link's words. The footer's own contact lines, one a line, and its links to the studio's pages elsewhere, one a line
 * (`Instagram https://…`, `https:` only).
 */
const THEME_SETTINGS: Column[] = [
  text("accent_2", 7, "Second accent", opt),
  text("accent_2_dark", 7, "Second accent, dark theme", opt),
  text("page_bg", 7, "Page background", opt),
  text("page_bg_dark", 7, "Page background, dark theme", opt),
  text("surface_bg", 7, "Surface colour", opt),
  text("surface_bg_dark", 7, "Surface colour, dark theme", opt),
  choice("heading_face", "Heading face", FACE_CHOICES, opt),
  choice("text_face", "Text face", FACE_CHOICES, opt),
  choice("shape", "Corners", { square: "Square", soft: "Slightly rounded", round: "Round" }, opt),
  text("home_sections", 120, "Home page sections", opt),
  { ref: "announcement_on", type: "bool", nullable: true, label: l("Announcement shown") },
  text("announcement_text", 160, "Announcement", { ...opt, rules: { personal: false } }),
  text("announcement_link", 300, "Announcement link", { ...opt, rules: { personal: false } }),
  text("announcement_link_label", 40, "Announcement link label", { ...opt, rules: { personal: false } }),
  text("footer_contact", 400, "Footer contact lines", { ...opt, rules: { personal: false } }),
  text("footer_links", 1000, "Footer links", { ...opt, rules: { personal: false } }),
];

// ── memberships ─────────────────────────────────────────────────────────────

/** The plan periods Adminium bills by, as the plan's `period` holds them. */
export const PLAN_PERIODS: Record<string, string> = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" };
/** The most credits a period gives: a pack Offers makes holds at most 50 uses. */
export const PLAN_CREDITS_MAX = 50;

/** A membership's status, as Adminium writes it (the manifest's `memberships` maps each of its own words to one). */
export const MEMBER_STATUSES: Record<string, string> = {
  pending: "Sign-up open",
  trial: "Trial",
  active: "Current",
  past_due: "Past due",
  lapsed: "Lapsed",
  paused: "Paused",
  ending: "Ending",
  ended: "Ended",
};
const MEMBER_TONES: Record<string, Tone> = { pending: "info", trial: "info", active: "pos", past_due: "warn", lapsed: "danger", paused: "neutral", ending: "warn", ended: "neutral" };
/** The statuses a member price counts in (`memberships.counts`). */
export const COUNTING = ["trial", "active", "past_due", "ending"];
/** How a member pays: charged by the payment service, by a pay link before each renewal, or not yet (a trial with no card). */
export const MEMBER_WAYS: Record<string, string> = { provider: "Card or PayPal", link: "Pay link", trial: "Free trial, no card" };

/** What a period row is, and where its payment stands, as Adminium writes them. */
export const PERIOD_KINDS: Record<string, string> = { period: "Period", difference: "Upgrade difference", fee: "Joining fee", trial: "Free trial" };
export const PERIOD_STATES: Record<string, string> = { due: "Payment due", paid: "Paid", refunded: "Refunded", disputed: "Disputed", void: "Void" };
const PERIOD_TONES: Record<string, Tone> = { due: "warn", paid: "pos", refunded: "neutral", disputed: "danger", void: "neutral" };

/**
 * A column of the membership's plan, or of the plan a change waits for, copied whenever the link moves. The waiting
 * plan's copies keep the last one's words once no change waits: a period reads them only while its own copy of the
 * link is filled.
 */
const planCopy = (from: string) => ({ copy: { via: "plan_id", from, mode: "always" } });
const nextPlanCopy = (from: string) => ({ copy: { via: "next_plan_id", from, mode: "always" } });
/** A column of the membership, copied when the period is written and kept as it was. */
const memberCopy = (from: string) => ({ copy: { via: "membership_id", from, mode: "always" } });
/** A column of the plan the period pays for, copied when the period is written and kept as it was. */
const periodPlanCopy = (from: string) => ({ copy: { via: "plan_id", from, mode: "always" } });

/**
 * The credits a period gives: the credits of the plan it pays for (Adminium names that plan on every period it
 * writes: the one in force, or the one a change brings in at the renewal). The difference of an upgrade at once gives
 * what the new plan gives more than the plan the member holds while it is written. A joining fee gives none, nor does
 * an unlimited plan. Empty when there is nothing to give.
 */
const PACK_USES = {
  if: [
    // A free trial's credits, where the studio gives them, come as a trial period: the plan's credits, as a period's.
    { or: [{ eq: ["kind", "period"] }, { eq: ["kind", "trial"] }] },
    "credits",
    {
      if: [
        { and: [{ eq: ["kind", "difference"] }, { gt: [{ sub: [c0("credits"), c0("held_credits")] }, 0] }] },
        { sub: [c0("credits"), c0("held_credits")] },
        NOTHING,
      ],
    },
  ],
};
/** Which pack: 1 for a service's, 2 for a category's. Empty: no pack. */
const PACK_ROUTE = {
  if: [{ isNull: "pack_uses" }, NOTHING, { if: [{ eq: ["credits_for", "item"] }, 1, { if: [{ eq: ["credits_for", "category"] }, 2, NOTHING] }] }],
};

/** A pack for a paid period: no money (the period's payment is the sale), no mail of its own, and a hard last day. */
const periodPack = (id: string, route: number, target: string, name: string, what: "item" | "category") => ({
  id,
  into: { addOn: "offers", ledger: "value", action: "sell-pack" },
  needs: "memberships",
  only: { column: "pack_route", eq: route },
  post: { on: { column: "credited", in: [1] } },
  map: {
    amount: { value: 0 },
    name,
    uses: "pack_uses",
    what: { value: what },
    target,
    holder_email: "holder_email",
    proved: { value: true },
    tax_later: { value: false },
    valid_until: "ends_on",
    quiet: { value: true },
  },
});

/**
 * A paid period's credits, as a pack in the member's name (Offers): made when its money stands, recalled when the
 * money goes back (a refund, or a dispute lost), with whatever was used of it standing. Offers keys a pack to one
 * service or one category, so each is a rule of its own.
 */
const PERIOD_POSTINGS = [
  periodPack("credits", 1, "credits_service_id", "plan_name", "item"),
  periodPack("credits-category", 2, "credits_category_id", "plan_name", "category"),
  {
    id: "credits-recall",
    into: { addOn: "offers", ledger: "value", action: "recall-pack" },
    needs: "memberships",
    only: { column: "pack_route", set: true },
    post: { on: { column: "state", in: ["refunded"], from: ["paid", "disputed"] } },
    reverse: { on: { column: "credited", in: [1] } },
    map: { sale: { row: true }, even_if_used: { value: true } },
  },
];

// ── the tables ──────────────────────────────────────────────────────────────

export const TABLES: Table[] = [
  {
    // One row, written at install. No time zone (the clock is the connection's, MOD-4) and no review hour (fixed in the outbox).
    ref: "settings",
    label: l("Studio settings"),
    labelPlural: l("Studio settings"),
    keyField: "studio_name",
    columns: [
      id,
      // Empty until the studio names itself: a sample's row fills only what is empty (MOD-5).
      text("studio_name", 80, "Studio name", { ...opt, rules: { personal: false } }),
      text("tagline", 120, "A line about the studio", { ...opt, rules: { personal: false } }),
      // The built-in skin the guest pages wear (`src/customer/skins/`): Studio, Bookings' own look, when empty.
      choice("skin", "Skin", { studio: "Studio", soft: "Soft", editorial: "Editorial", arch: "Arch" }, opt),
      // The studio's own look on the guest pages: its logo in the header, the footer and the browser tab, and its
      // accent in each theme, held to AA on the page whatever is typed (`src/customer/brand.ts`). Empty, Studio's own.
      { ref: "logo", type: "text", maxLength: 64, nullable: true, semantic: "image", label: l("Logo"), rules: { file: { accept: ["png", "jpeg", "webp"], maxBytes: 5242880 } } },
      text("accent", 7, "Accent colour", opt),
      text("accent_dark", 7, "Accent colour, dark theme", opt),
      ...THEME_SETTINGS,
      text("address_line1", 120, "Address", { ...opt, rules: { personal: false } }),
      text("city", 80, "City", { ...opt, rules: { personal: false } }),
      text("region", 40, "State", { ...opt, rules: { personal: false } }),
      text("zip", 12, "ZIP code", { ...opt, rules: { personal: false } }),
      // Where a reply to any of the studio's e-mails goes (FIL-10).
      text("email", 254, "Studio e-mail", { ...opt, semantic: "email", rules: { personal: false, validation: { format: "email" } } }),
      text("website", 200, "Website", { ...opt, rules: { personal: false, validation: { format: "url" } } }),
      // The studio's own number: a text from a sender name gives it for stopping. The studio's, never a person's.
      text("phone", 32, "Studio phone", { ...opt, rules: { personal: false, validation: { format: "phone" } } }),
      // A booking's code is this, then its number. A studio's own letters, never Lumen's (MOD-15).
      text("code_prefix", 12, "Booking code starts with", opt),
            int("grid_min", "Times start every (minutes)", { default: 15, rules: { validation: { min: 5, max: 120 } } }),
      int("notice_min", "Guests book at least (minutes ahead)", { default: 120, rules: { validation: { min: 0, max: 20160 } } }),
      int("window_days", "Guests book up to (working days ahead)", { default: 30, rules: { validation: { min: 1, max: 365 } } }),
      int("cancel_hours", "Free to cancel until (hours before)", { default: 24, rules: { validation: { min: 0, max: 720 } } }),
      int("hold_min", "A time is held while paying for (minutes)", { default: 15, rules: { validation: { min: 5, max: 60 } } }),
      int("link_hold_hours", "A deposit link holds the time for (hours)", { default: 24, rules: { validation: { min: 1, max: 168 } } }),
      int("offer_hours", "A waiting-list offer lasts (hours)", { default: 24, rules: { validation: { min: 1, max: 168 } } }),
      bool("online_booking", "Online booking is on", true),
      // The owner's own switch (cQ32): off, every service is paid at the studio. On, a deposit service is booked only
      // while payments answer, so a pause of the payment service never hands out free holds.
      choice("online_payments", "Take deposits online", { off: "No: paid at the studio", on: "Yes" }, { default: "off" }),
      bool("reviews_on", "Ask for reviews", true),
      int("review_reminder_days", "Remind about a review after (days)", { default: 4, rules: { validation: { min: 1, max: 14 } } }),
      text("google_review_link", 300, "Google review link", { ...opt, rules: { validation: { format: "url" } } }),
      // "Show reviews on our site". Off, Adminium reads no review and no total through the app's keys, nothing can be
      // published, and a review sent meanwhile stays private for good. On for an updated studio, which showed them before.
      bool("reviews_public", "Show reviews on our site", true),
      // How a new review goes out (`review.publish`). An updated studio starts on "check each one first", as every review
      // went before; a new install's row is seeded "hold". A change applies to reviews sent after it.
      choice("reviews_publish", "New reviews", PUBLISH_MODES, { default: "check" }),
      // The one-time note on Reviews offering "publish at once" after the update: a new install's row is seeded without it.
      bool("reviews_publish_note", "Show the note about how reviews go out", true),
      // 1 while the site shows reviews: the review e-mails say "good and bad alike" only then.
      { ref: "reviews_shown", type: "int", nullable: true, label: l("Reviews shown on the site"), rules: { formula: { if: [{ eq: ["reviews_public", true] }, 1, NOTHING] } } },
      // What a booking's event says in a person's own calendar (cQ19).
      choice("event_detail", "Calendar events show", { name: "First name and initial", service: "The service only" }, { default: "name" }),
      ...LEGAL_SETTINGS,
    ],
  },
  {
    // Whether the Offers & gift cards in use keeps points, in one row an owner's desk writes as it opens: a visit hands
    // its points over only then (`AdminiumDesk.carryPoints`). Beside it the program as Offers has it, for the guest pages
    // of a studio whose Offers shows it to no page yet; from any newer one they read it there. It is set in Offers, never here.
    ref: "points_rules",
    label: l("Points program"),
    labelPlural: l("Points program"),
    keyField: "name",
    columns: [
      id,
      // One row, whichever screen wrote it first.
      text("name", 16, "Name", { default: "points", unique: true, rules: { personal: false } }),
      // 1 while the Offers in use keeps points, empty otherwise: every booking keeps it as it was when it was made.
      int("points_on", "Points are on", { ...opt, rules: { personal: false } }),
      // 1 once that Offers also takes the rate a visit was booked at.
      int("points_rated", "The rate of a visit is kept", { ...opt, rules: { personal: false } }),
      choice("points_by", "Points are counted by", { money: "Money spent", order: "Visit" }, opt),
      { ref: "points_each", type: "decimal", scale: 2, nullable: true, label: l("Points for each"), rules: { personal: false } },
      { ref: "points_from", type: "decimal", scale: "currency", nullable: true, label: l("Points from a visit of"), rules: { personal: false } },
      int("points_months", "Months points are kept", { ...opt, rules: { personal: false } }),
      int("points_warn_days", "Days a customer is told before points end", { ...opt, rules: { personal: false } }),
      { ref: "points_terms", type: "text", nullable: true, label: l("Terms of the points program"), rules: { personal: false } },
    ],
  },
  {
    ref: "opening_hours",
    label: l("Opening hours"),
    labelPlural: l("Opening hours"),
    keyField: "weekday",
    columns: [id, weekday({ unique: true }), hhmm("opens", "Opens", { default: "09:00", rules: { notAfter: { column: "closes" } } }), hhmm("closes", "Closes", { default: "18:00" }), bool("open", "Open", true)],
  },
  {
    // The studio's closures (no person) and each person's days off (a person), one table the booking rule reads (cT11).
    ref: "closures",
    label: l("Closure"),
    labelPlural: l("Closures"),
    keyField: "name",
    belongs: [{ column: "team_id", person: "user_id" }],
    columns: [
      id,
      fk("team_id", "team", "Who is away (empty: the whole studio)", opt),
      date("from_date", "From"),
      date("to_date", "To", { rules: { notBefore: { column: "from_date" } } }),
      text("name", 80, "Name"),
      bool("active", "Closed", true),
      // 1 for the whole studio: what the public read filters on, so a person's day off is never served.
      { ref: "studio_wide", type: "int", nullable: true, label: l("The whole studio"), rules: { formula: { if: [{ isNull: "team_id" }, 1, 0] } } },
      // The day Holiday calendars brought in, when it did (MON-14).
      addOnLink("holiday_id", "holiday-calendars", "holidays", "Public holiday"),
    ],
  },
  {
    ref: "categories",
    label: l("Category"),
    labelPlural: l("Categories"),
    keyField: "name",
    columns: [id, text("name", 60, "Name", { semantic: "name" }), text("icon", 40, "Icon", { default: "sparkles" }), int("position", "Position", { default: 0 })],
  },
  {
    ref: "services",
    label: l("Service"),
    labelPlural: l("Services"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name", { semantic: "name" }),
      fk("category_id", "categories", "Category"),
      text("blurb", 200, "A line about it", opt),
      int("minutes", "Length (minutes)", { default: 60, rules: { validation: { min: 5, max: 600 } } }),
      int("buffer_min", "Clear-up after (minutes)", { default: 0, rules: { validation: { min: 0, max: 120 } } }),
      price("price", "Price", { default: 0, rules: { validation: { min: 0 } } }),
      choice("online", "Paid", PAY_MODES, { default: "none" }),
      price("deposit", "Deposit", { ...opt, rules: { requiredWhen: { column: "online", in: ["deposit"] }, validation: { min: 0.01 } } }),
      // The tax inside its price, in percent, for the books alone: no page and no mail prints it. Empty: the rate the owner
      // matched the visits with when they connected their books.
      { ref: "tax_rate", type: "decimal", scale: 3, nullable: true, label: l("Tax rate (%)"), rules: { validation: { min: 0, max: 50 } } },
      // A plain yes for a door to hold a booking to: `agrees` has no "not equal" (MON-4).
      { ref: "pays_online", type: "int", nullable: true, label: l("Takes money online"), rules: { formula: { if: [{ neq: ["online", "none"] }, 1, 0] } } },
      bool("bookable_online", "Bookable online", true),
      choice("anyone_pick", "\"Anyone\" goes to", { even: "Share evenly", order: "In team order" }, { default: "even" }),
      text("bring", 200, "What to bring", opt),
      // The owner's word that this is a leisure service on a set date, with no right of withdrawal (§ 312g(2) no. 9 BGB).
      // Off by default: most personal services carry the right. Product research, not legal advice.
      bool("leisure", "Leisure on a set date (no right of withdrawal)", false),
      // Booked online only by a signed-in member whose plan covers it (the members' door): everyone else is shown
      // "Join to book". Off by default, and nothing changes for a studio that never sells memberships.
      bool("members_only", "Members only", false),
      // How long before a visit its reminder is written: the day before, at 10 AM (D26). A number the outbox reads, not a setting anyone edits.
      int("remind_hours", "Reminder lead (hours)", { default: 24, rules: { validation: { min: 1, max: 48 } } }),
      bool("active", "Offered", true),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "team",
    label: l("Team member"),
    labelPlural: l("Team"),
    keyField: "name",
    belongs: [{ column: "user_id" }],
    // Each person may connect their own calendar. A person switched off has their connection ended.
    connectedAccounts: { from: CALENDAR_ADD_ONS, address: "email", name: "name", active: "active" },
    columns: [
      id,
      text("name", 80, "Name", { semantic: "name", rules: { personal: false } }),
      text("role_title", 80, "Role", opt),
      text("tint", 7, "Colour", { default: "#6f8bb0" }),
      bool("active", "Active", true),
      bool("bookable_online", "Bookable online", true),
      int("position", "Team order", { default: 0 }),
      // Their Adminium sign-in: what makes a booking "theirs".
      text("user_id", 64, "Adminium sign-in", { ...opt, rules: { staff: true } }),
      // Where a connect link goes. A person with no sign-in gets no staff notice (MOD-17).
      text("email", 254, "Work e-mail", { ...opt, semantic: "email", rules: { validation: { format: "email" } } }),
    ],
  },
  {
    ref: "team_services",
    label: l("Service a person does"),
    labelPlural: l("Services people do"),
    belongs: [{ column: "team_id", person: "user_id" }],
    unique: [["team_id", "service_id"]],
    columns: [id, fk("team_id", "team", "Team member"), fk("service_id", "services", "Service")],
  },
  {
    ref: "team_hours",
    label: l("Team hours"),
    labelPlural: l("Team hours"),
    belongs: [{ column: "team_id", person: "user_id" }],
    unique: [["team_id", "weekday"]],
    columns: [
      id,
      fk("team_id", "team", "Team member"),
      weekday(),
      hhmm("opens", "Starts", { default: "09:00", rules: { notAfter: { column: "closes" } } }),
      hhmm("closes", "Finishes", { default: "17:00" }),
      hhmm("break_start", "Break from", { ...opt, rules: { notBefore: { column: "opens" }, notAfter: { column: "break_end" } } }),
      hhmm("break_end", "Break until", { ...opt, rules: { notAfter: { column: "closes" } } }),
    ],
  },
  {
    ref: "time_off",
    label: l("Time off"),
    labelPlural: l("Time off"),
    keyField: "why",
    belongs: [{ column: "team_id", person: "user_id" }],
    columns: [
      id,
      fk("team_id", "team", "Team member"),
      at("starts_at", "From", { rules: { venueLocal: true } }),
      at("ends_at", "Until", { rules: { venueLocal: true, notBefore: { column: "starts_at" } } }),
      text("why", 120, "Why", opt),
    ],
  },
  {
    // The busy times of a person's connected calendar: start and end only, written by the engine, read by no role (cT1).
    ref: "calendar_busy",
    label: l("Calendar busy time"),
    labelPlural: l("Calendar busy times"),
    private: true,
    indexes: [["team_id", "starts_at"]],
    columns: [
      id,
      fk("team_id", "team", "Team member"),
      at("starts_at", "From"),
      at("ends_at", "Until"),
      text("account", 64, "Account"),
    ],
  },
  {
    ref: "customers",
    label: l("Customer"),
    labelPlural: l("Customers"),
    keyField: "name",
    belongs: [{ through: { table: "bookings", link: "customer_id", user: "team_id", person: "user_id" } }],
    columns: [
      id,
      // Empty once the person asked to be forgotten.
      text("name", NAME_MAX, "Name", { ...opt, semantic: "name" }),
      // Empty for a walk-in with no address. Unique once folded.
      text("email", 254, "E-mail", { ...opt, unique: true, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("phone", 32, "Phone", { ...opt, rules: { validation: { format: "phone" } } }),
      language("language"),
      // The `surveys` consent, as the consent log keeps it (cQ10).
      bool("review_requests", "Ask for reviews", true),
      text("staff_note", 500, "Note for the studio", { ...opt, rules: { personal: true } }),
      at("forgotten_at", "Details deleted", opt),
      // Written only when the customer deletes their own details: an erasure the studio makes sets the moment above and
      // runs no rule. What ends their visits reads this one (`automations.ts`).
      at("left_at", "Deleted by the customer", { ...opt, rules: stamp("now", { column: "forgotten_at", filled: true }) }),
      at("created_at", "Added", { ...opt, role: "created_at", rules: stamp("now", "create") }),
      // When they last bought a pack, paid: a visit from a pack bought less than 14 days before it asks for the
      // early-start tick. The latest of their paid packs, so it never says "older" than the pack a visit is paid from.
      at("pack_bought_at", "Last pack bought", { ...opt, rules: { rollup: { from: "purchases", via: "customer_id", latest: { of: "paid_at", by: "pack_order" } } } }),
    ],
  },
  {
    ref: "waitlist",
    label: l("Waiting-list entry"),
    labelPlural: l("Waiting list"),
    keyField: "name",
    columns: [
      id,
      fk("customer_id", "customers", "Customer", opt),
      // Both empty once the person is erased; the door requires them.
      text("name", NAME_MAX, "Name", { ...opt, semantic: "name" }),
      text("email", 254, "E-mail", { ...opt, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      language("language"),
      fk("service_id", "services", "Service"),
      fk("team_id", "team", "With (empty: anyone)", opt),
      date("day", "Day"),
      choice("state", "State", { waiting: "Waiting", offered: "Offered", booked: "Booked", closed: "Closed" }, {
        default: "waiting",
        tones: { waiting: "info", offered: "accent", booked: "pos", closed: "neutral" },
      }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      at("created_at", "Added", { ...opt, role: "created_at", rules: stamp("now", "create") }),
    ],
    states: WAITLIST_LIFE,
  },
  {
    // Not kept by law: the money is, in `payments`. Erasing a person blanks the copies on their bookings (ACC-10).
    ref: "bookings",
    label: l("Booking"),
    labelPlural: l("Bookings"),
    keyField: "code",
    belongs: [{ column: "team_id", person: "user_id" }],
    indexes: [["starts_at"], ["customer_id", "starts_at"]],
    booking: {
      start: "starts_at",
      minutes: "minutes",
      buffer: "buffer_min",
      resource: "team_id",
      kind: "service_id",
      countWhere: { column: "state", values: HOLDS_TIME },
      // An offer holds nothing, and is judged as a new booking when it is taken (cQ33).
      placedFrom: ["offered"],
      eligible: {
        table: "team_services",
        resource: "team_id",
        kind: "service_id",
        order: { table: "team", column: "position", active: "active", public: "bookable_online" },
      },
      hours: {
        practice: { table: "opening_hours", weekday: "weekday", open: "open", opens: "opens", closes: "closes" },
        own: { table: "team_hours", resource: "team_id", weekday: "weekday", opens: "opens", closes: "closes", breakStart: "break_start", breakEnd: "break_end", within: "practice" },
      },
      closures: { table: "closures", from: "from_date", to: "to_date", resource: "team_id", active: "active" },
      busy: [
        { table: "time_off", resource: "team_id", start: "starts_at", end: "ends_at" },
        { table: "calendar_busy", resource: "team_id", start: "starts_at", end: "ends_at", engine: { account: "account" } },
      ],
      anyone: { pick: { column: "anyone_pick" }, made: "made_at", flag: "picked_by_anyone" },
      // Out to each person's own calendar, and their busy times in. A booking still being paid for is on nobody's phone.
      sync: {
        when: { column: "state", values: ["booked", "arrived", "done"] },
        calendarName: { table: "settings", column: "studio_name" },
        title: { service: "service_id.name", person: "name" },
        detail: { default: "first-name+initial", max: "first-name+initial" },
      },
      // A booking as a calendar entry: the invitation, the add-to-calendar links, and a person's private feed. No note, phone or price.
      calendar: {
        revision: "revision",
        title: ["service_id", "name"],
        code: "code",
        studio: { name: setting("studio_name"), address: setting("address_line1"), website: setting("website") },
        notice: CALENDAR_NOTICE,
        feed: { own: "email", active: "active", detail: setting("event_detail"), customer: ["customer_id", "name"] },
      },
      grid: setting("grid_min"),
      windowDays: setting("window_days"),
      windowFor: "guests",
      noticeMinutes: setting("notice_min"),
    },
    // Offers & gift cards: what a code, a pack use or a card takes off, inside the save (CR-OFF-1).
    adjust: {
      by: { addOn: "offers" },
      needs: "offers",
      lines: [
        {
          self: true,
          price: "price",
          discount: "line_discount",
          what: [
            { column: "service_id", as: "item" },
            { column: "category_id", as: "category" },
          ],
        },
      ],
      order: {
        discount: "discount",
        customer: { link: "customer_id", address: "email", proved: "customer_proved", counts: { column: "state", in: ["done"] } },
      },
      codes: { table: "booking_codes", via: "booking_id", typed: "typed", code: "code_id", voucher: "voucher_id", removed: "removed_at" },
      uses: "uses",
      frozen: { to: ["done", "no_show", "cancelled", "lapsed"] },
    },
    postings: [
      // A pack use or a code: taken with the booking, kept on a late cancel or a no-show, given back otherwise (cQ31).
      { id: "uses", into: { addOn: "offers", ledger: "value", action: "redeem" }, needs: "offers", post: { on: { create: true } }, reverse: { on: { column: "gives_back", in: [1] } }, map: {} },
      // A done visit brings its member points; "Done" taken back takes them back. A visit a pack or a membership covered
      // came to nothing, and brings none. A refund after it is done leaves them: a manager corrects them in Offers.
      {
        id: "points",
        into: { addOn: "offers", ledger: "points", action: "points-earn" },
        needs: "points",
        post: { on: { column: "points_due", set: true } },
        reverse: { on: { to: ["arrived"], from: ["done"] } },
        map: { email: "email", base: "points_base", app: { value: "bookings" }, label: "code" },
      },
      // …and with the rate it was booked at, or the one the page showed while that changed: a visit in three weeks brings
      // what was said today. An Offers from before it takes the rate refuses a posting that names one, and "Done" with it,
      // so the row says which of the two is its own (`points_rated`).
      {
        id: "points-rated",
        into: { addOn: "offers", ledger: "points", action: "points-earn" },
        needs: "points",
        post: { on: { column: "points_due_rated", set: true } },
        reverse: { on: { to: ["arrived"], from: ["done"] } },
        map: { email: "email", base: "points_base", app: { value: "bookings" }, label: "code", rated_at: "made_at", rate: "points_each", rate_by: "points_by", rate_from: "points_from" },
      },
    ],
    // A visit may be reviewed once, by its customer: kept by Forms & surveys.
    review: {
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "service_id", name: ["service_id", "name"], detail: ["team_id", "name"] },
      // Arrived or done, and told about the review e-mail (`review_ask`).
      when: { path: ["review_ask"], in: [1] },
      person: ["customer_id"],
      // A typed address proves nothing: a booking's own link reviews only a proved booking (§0.2).
      proved: ["customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      // How a new review goes out, and whether the site shows any (Adminium 0.4.0-rc.5): the studio's two settings.
      publish: { mode: setting("reviews_publish"), site: setting("reviews_public") },
    },
    states: BOOKING_LIFE,
    columns: [
      id,
      // ── who and what ──
      int("number", "Number (running)", { ...opt, rules: { sequence: { start: 1001 } } }),
      text("code", 20, "Code", { ...opt, unique: true, rules: { format: { from: "number", prefixSetting: setting("code_prefix") } } }),
      fk("service_id", "services", "Service", { rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      fk("category_id", "categories", "Category", { ...opt, rules: frozen("service_id", "category_id") }),
      // Empty on a create means Anyone: Adminium picks, and says so in the next column.
      fk("team_id", "team", "With", opt),
      { ref: "picked_by_anyone", type: "bool", nullable: true, label: l("Picked by \"Anyone\"") },
      // 1 while Adminium's pick stays unsaid: "Anyone", still being paid for. What the public reads withhold the person by (§7).
      {
        ref: "who_hidden",
        type: "int",
        nullable: true,
        label: l("Who is not said yet"),
        // (The guard writes the person and its flag after this is worked out: on the create, the person is still empty.)
        rules: { formula: { if: [{ and: [{ eq: ["state", "paying"] }, { or: [{ isNull: "team_id" }, { eq: ["picked_by_anyone", true] }] }] }, 1, 0] } },
      },
      fk("customer_id", "customers", "Customer", opt),
      // Who proved who they are when it was made: the signed-in customer, or the staff member. Empty for a guest (ACC-6).
      text("proved_by", 64, "Proved by", { ...opt, rules: stamp({ claim: "id", staff: "user-id" }, "create") }),
      // The yes/no the review word and Offers read. Only Offers' step writes it, so without Offers it stays empty and a booking's
      // own link reviews nothing: signing in, or the review mail's own link (T06), still does. `proved_by` above is the desk's mark.
      { ref: "customer_proved", type: "bool", nullable: true, label: l("Made signed in or at the desk") },
      // 1 when it was made signed in or at the desk. What Your visits sorts by, with or without Offers, and without showing whose id `proved_by` holds.
      { ref: "made_proved", type: "int", nullable: true, label: l("Made signed in or at the desk"), rules: { formula: { if: [{ isNull: "proved_by" }, 0, 1] } } },
      // Empty once the person is erased; every door and the desk's form require it.
      text("name", NAME_MAX, "Name", { ...opt, semantic: "name" }),
      text("email", 254, "E-mail", { ...opt, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("phone", 32, "Phone", { ...opt, rules: { validation: { format: "phone" } } }),
      language("language"),
      text("note", 500, "Note from the guest", { ...opt, rules: { personal: true } }),
      text("staff_note", 500, "Note for the studio", { ...opt, rules: { personal: true } }),
      // The booking form's box: ticked, it records the person's "no" to review requests (cQ10). Its own column, by the engine's rule.
      bool("no_review_request", "No review request", false),
      // The booking form's box for texts: unticked, never required, and ticked only by the guest. Ticked, they
      // asked for texts about this booking; Adminium's consent log keeps the yes with its wording, and checks it at every send.
      bool("texts_ok", "Texts about this booking", false),
      // A guest's word or left out: it counts bookings, and nothing may branch on it (MOD-16). `made_from` below is Adminium's.
      choice("channel", "Booked through", CHANNELS, { default: "desk" }),
      // Where it was made, written once by Adminium from who made it: a guest page, or staff (the desk, Adminium's own
      // form). What the review request branches on; empty on a booking made before 0.2.11.
      choice("made_from", "Made from", { online: "A guest page", desk: "Staff" }, { ...opt, rules: { personal: false, stamp: { set: { byOrigin: { public: "online", staff: "desk" } }, on: "create", strict: true } } }),
      // Staff told the guest, when they made the booking, that a review request will follow (and read them the sentence).
      bool("told_reviews", "Told about the review e-mail", false),
      at("made_at", "Made", { ...opt, rules: stamp("now", "create") }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      fk("waitlist_id", "waitlist", "From the waiting list", opt),
      // ── when ──
      at("starts_at", "Starts", { rules: { venueLocal: true } }),
      int("minutes", "Minutes", { default: 60, rules: frozen("service_id", "minutes") }),
      int("buffer_min", "Clear-up (minutes)", { default: 0, rules: frozen("service_id", "buffer_min") }),
      // Until when a guest may move it, and cancel it for free: the moment the cancel window opens.
      at("free_until", "Free to change until", { ...opt, rules: stamp({ moment: { column: "starts_at", minus: { hours: setting("cancel_hours") } } }, { columns: ["starts_at"] }) }),
      // ── what the e-mails need to know about the time ──
      // When this time was set: a booking made or moved inside the last day gets no reminder, because its own mail is one (cQ11, FIL-8).
      at("time_set_at", "Time set", { ...opt, rules: stamp("now", { columns: ["starts_at"] }) }),
      // The moment the reminder would go: 10 AM on the day before, on the studio's clock.
      at("remind_at", "Reminder goes out", { ...opt, rules: stamp({ moment: { column: "starts_at", time: "10:00", minus: { days: 1 } } }, { columns: ["starts_at"] }) }),
      { ref: "reminds", type: "int", nullable: true, label: l("Gets a reminder"), rules: { formula: { if: [{ and: REMINDS }, 1, 0] } } },
      // The same, as a text: only for a guest who ticked the box on this booking. The send path still asks the consent
      // log and the do-not-text list, and skips a reminder the sending hours would push past the visit.
      { ref: "text_reminds", type: "int", nullable: true, label: l("Gets a reminder text"), rules: { formula: { if: [{ and: [...REMINDS, { eq: ["texts_ok", true] }] }, 1, 0] } } },
      // The morning the review request goes: the review reminder's days count from here, as K10 says them.
      at("review_from", "Review reminder counts from", { ...opt, rules: stamp({ moment: { column: "starts_at", plus: { days: 1 } } }, { columns: ["starts_at"] }) }),
      // Each time it becomes booked: a time paid for later, or an offer taken later, was not "booked" until then.
      at("booked_at", "Booked at", { ...opt, rules: stamp("now", onState("state", "booked")) }),
      // Empty once the free window had already closed when the time was set or the booking became booked, or when the
      // reminder goes: the mail then says the other sentence (L3-F7).
      int("free_hours", "Hours free to change, when set", {
        ...opt,
        rules: {
          formula: {
            floor: {
              if: [
                { isNull: "booked_at" },
                { hoursBetween: ["time_set_at", "free_until"] },
                {
                  if: [
                    // A moment after the deadline reads as empty, which `min` would pass over: asked of each in turn.
                    { and: [{ gte: [{ coalesce: [{ hoursBetween: ["time_set_at", "free_until"] }, -1] }, 0] }, { gte: [{ coalesce: [{ hoursBetween: ["booked_at", "free_until"] }, -1] }, 0] }] },
                    { min: [{ hoursBetween: ["time_set_at", "free_until"] }, { hoursBetween: ["booked_at", "free_until"] }] },
                    NOTHING,
                  ],
                },
              ],
            },
          },
        },
      }),
      int("free_at_reminder", "Hours free to change, at the reminder", { ...opt, rules: { formula: { floor: { hoursBetween: ["remind_at", "free_until"] } } } }),
      // The calendar file's count: a change of time or a cancel is a new revision of the same event (cT12).
      int("revision", "Revision", { default: 0 }),
      // ── money ──
      money("price", "Price", frozen("service_id", "price")),
      choice("pay_mode", "Paid", PAY_MODES, { ...opt, rules: frozen("service_id", "online") }),
      money("deposit", "Deposit", frozen("service_id", "deposit")),
      // Which public door made it, and whether that door fits how the service is paid (MON-4). A door's `agrees` also binds
      // every staff create, so the check reads this: a booking the desk makes has no door, and always fits.
      choice("door", "Booked through door", { at_studio: "Paid at the studio", with_money: "With money online", deposits_off: "Deposits switched off", member: "A member's booking" }, opt),
      { ref: "service_pays", type: "int", nullable: true, label: l("Service takes money online"), rules: frozen("service_id", "pays_online") },
      // The service's "Members only" when the booking was made: only the members' door books such a service online.
      { ref: "service_members", type: "bool", nullable: true, label: l("Members-only service"), rules: frozen("service_id", "members_only") },
      {
        ref: "door_fits",
        type: "int",
        nullable: true,
        label: l("The door fits the service"),
        rules: {
          formula: {
            if: [
              // A row made from the waiting list is an offer, and nothing else (the entry could never move on otherwise).
              { isNull: "waitlist_id" },
              {
                if: [
                  {
                    or: [
                      { and: [{ eq: ["door", "at_studio"] }, { eq: ["service_pays", 1] }] },
                      { and: [{ eq: ["door", "with_money"] }, { eq: ["service_pays", 0] }] },
                      { and: [{ eq: ["door", "deposits_off"] }, { eq: ["service_pays", 0] }] },
                      // The members' door takes no money online, and only a members-only service; the other three never one.
                      { and: [{ eq: ["door", "member"] }, { eq: ["service_pays", 1] }] },
                      { and: [{ eq: ["door", "member"] }, MEMBERS_SERVICE_NOT] },
                      { and: [{ or: [{ eq: ["door", "at_studio"] }, { eq: ["door", "with_money"] }, { eq: ["door", "deposits_off"] }] }, MEMBERS_SERVICE] },
                    ],
                  },
                  0,
                  1,
                ],
              },
              { if: [{ eq: ["state", "offered"] }, 1, 0] },
            ],
          },
        },
      },
      // Written by the door that asks for money, or by the desk with a deposit link. Fixed once the booking is made.
      bool("ask_online", "Asked to pay online", false),
      // The owner's switch as it stood when the row was made: an offer of a money service asks for money while it was on.
      text("deposits_then", 8, "Deposits online when made", { ...opt, rules: { default: { from: setting("online_payments") } } }),
      // What codes and a pack took off (Offers), the booking's whole and its one line.
      amount("discount", "Reductions"),
      amount("line_discount", "Reduction on the visit"),
      // What the visit comes to, after a code or a pack.
      money("net_price", "Price after reductions", { formula: { max: [0, { sub: [c0("price"), c0("discount")] }] } }),
      // What is asked online: the deposit or the price, less what a code or a pack covered. An offer asks by the switch.
      money("asked", "Asked online", {
        formula: {
          if: [
            { isNull: "waitlist_id" },
            { if: [{ eq: ["ask_online", true] }, ASKED, 0] },
            { if: [{ eq: ["deposits_then", "on"] }, ASKED, 0] },
          ],
        },
      }),
      // What the payments hold, online or at the studio, up to what the visit comes to.
      money("paid", "Paid", { rollup: { from: "payments", via: "booking_id", sum: "kept", balance: { column: "balance", of: "net_price" }, cap: true } }),
      amount("balance", "Still owing"),
      // Of what is paid, the part a gift card paid. A card's part goes back to the card, never to a bank (cQ31, MON-8).
      money("card_paid", "Paid by gift card", { rollup: { from: "payments", via: "booking_id", sum: "card_part" } }),
      // What is still to pay online: it falls to nothing as money lands (MON-1).
      money("pay_due", "Still to pay online", { formula: { max: [0, { sub: ["asked", c0("paid")] }] } }),
      money("refunded", "Refunded", { rollup: { from: "payments", via: "booking_id", sum: "returned" } }),
      // Written down as given back by hand: never more than what was taken still holds after what went back online.
      { ...money("given_back", "Given back by hand", { rollup: { from: "payments", via: "booking_id", sum: "amount", where: { column: "kind", eq: "given_back" }, balance: { column: "may_give", of: "taken_left" }, cap: true } }), hidden: true },
      { ...money("taken_left", "Taken, less refunds", { rollup: { from: "payments", via: "booking_id", sum: "kept", where: { column: "kind", eq: "taken" } } }), hidden: true },
      { ...amount("may_give", "Can still be given back"), hidden: true },
      // What the visit comes to in the books, before anything that went back: its price, or all that was ever taken for it
      // where that is more. Part of a deposit given back before the visit is owed again: 50 taken, 20 given back and 70 paid
      // at the desk are 120 for a visit of 100, and the 20 takes its part off again. Not paid again, it has made the visit cheaper.
      { ...money("books_total", "Total for the books", { formula: { max: [c0("net_price"), { add: [c0("taken_left"), { sub: [c0("refunded"), c0("given_back")] }] }] } }), hidden: true },
      // The visit's own tax rate in the books: its service's when it is booked (a deposit is open money at that rate), and once
      // more as the visit is done, missed or cancelled, for tax goes by the day of the visit. After that it stays as it is.
      // `service_rate` only keeps in step with the service, so that the stamp finds today's rate on the row.
      { ref: "service_rate", type: "decimal", scale: 3, nullable: true, hidden: true, label: l("Tax rate of its service (%)"), rules: { copy: { via: "service_id", from: "tax_rate", mode: "always", follow: true } } },
      { ref: "tax_rate", type: "decimal", scale: 3, nullable: true, hidden: true, label: l("Tax rate (%)"), rules: stamp({ copy: "service_rate" }, ["create", onState("state", "done", "no_show", "cancelled")]) },
      // With no rate of its own there is no tax beside the sum: the books take it at the rate the owner matched.
      { ...money("books_tax", "Tax for the books", { formula: { div: [{ mul: [c0("books_total"), c0("tax_rate")] }, { add: [100, c0("tax_rate")] }] } }), hidden: true },
      { ...money("books_net", "Total for the books, without tax", { formula: { sub: [c0("books_total"), c0("books_tax")] } }), hidden: true },
      // For the e-mails: each is empty when there is nothing to say, so the line is left out (a formula divided by zero is empty).
      // What came in online or from a gift card: the only money a cancel gives back by itself. Cash at the studio is the desk's to return.
      money("paid_online", "Paid online", { rollup: { from: "payments", via: "booking_id", sum: "online_part" } }),
      money("shown_paid", "Paid (for the e-mails)", { formula: { if: [{ gt: [c0("paid_online"), 0] }, "paid_online", NOTHING] } }),
      money("rest_at_studio", "To pay at the studio", {
        formula: {
          if: [{ gt: [{ sub: [c0("net_price"), { max: [c0("asked"), c0("paid")] }] }, 0] }, { sub: [c0("net_price"), { max: [c0("asked"), c0("paid")] }] }, NOTHING],
        },
      }),
      // Empty while "Anyone" chose the person: a mail about a time still being paid for does not say who (§7).
      { ref: "named_person", type: "int", nullable: true, label: l("Person chosen by name (for the e-mails)"), rules: { formula: { if: [{ eq: ["picked_by_anyone", true] }, NOTHING, 1] } } },
      // Written by the rule that tells the specialist, so an undo back to booked does not tell them again.
      at("specialist_told_at", "Specialist told", opt),
      { ref: "shown_anyone", type: "int", nullable: true, label: l("Chosen as Anyone (for the e-mails)"), rules: { formula: { if: [{ eq: ["picked_by_anyone", true] }, 1, NOTHING] } } },
      // R5: a deposit link holds the time until `link_until`; pressing Pay starts the usual minutes.
      bool("deposit_link", "Deposit link sent", false),
      at("link_until", "Deposit link holds until", {
        ...opt,
        rules: stamp({ addMinutes: { hours: setting("link_hold_hours"), notAfter: { column: "starts_at" } } }, onState("state", "paying")),
      }),
      bool("pay_started", "Pay pressed", false),
      at("pay_until", "Pay by", {
        ...opt,
        rules: stamp({ addMinutes: { minutes: setting("hold_min"), notAfter: { column: "starts_at" } } }, onStateBool("pay_started")),
      }),
      // ── state ──
      choice("state", "State", BOOKING_STATES, {
        default: "booked",
        tones: { offered: "accent", paying: "warn", booked: "info", arrived: "pos", done: "neutral", no_show: "danger", cancelled: "neutral", lapsed: "neutral" },
      }),
      // An offer ends by itself: so many hours from when it is made, and never after the visit starts (MOD-8).
      at("offer_until", "Offer open until", {
        ...opt,
        // Never inside a guest's notice either: the desk may not offer a time a guest could not book (cQ33).
        rules: stamp({ addMinutes: { hours: setting("offer_hours"), notAfter: { column: "starts_at", minus: { minutes: setting("notice_min") } } } }, onState("state", "offered")),
      }),
      at("arrived_at", "Arrived at", { ...opt, rules: { stamp: { set: "now", on: onState("state", "arrived"), clearOnBack: true } } }),
      at("done_at", "Done at", { ...opt, rules: { stamp: { set: "now", on: onState("state", "done"), clearOnBack: true } } }),
      at("cancelled_at", "Cancelled at", { ...opt, rules: stamp("now", onState("state", "cancelled")) }),
      choice("cancelled_by", "Cancelled by", { customer: "The customer", studio: "The studio" }, opt),
      text("cancel_reason", 200, "Why it was cancelled", { ...opt, rules: { requiredWhen: { column: "cancelled_by", in: ["studio"] } } }),
      // Empty unless a customer cancelled inside the window (MON-9).
      { ref: "late_cancel", type: "bool", nullable: true, label: l("Late cancellation") },
      // 1 once the booking ended in a way that gives a pack use or a card's part back: a free cancel, or a time let go.
      // A late cancel and a no-show keep it (MON-10, cQ31). What the reverse of the `uses` posting watches.
      {
        ref: "gives_back",
        type: "int",
        nullable: true,
        label: l("Gives back what it used"),
        rules: { formula: { if: [{ or: [{ and: [{ eq: ["state", "cancelled"] }, { isNull: "late_cancel" }] }, { eq: ["state", "lapsed"] }] }, 1, 0] } },
      },
      choice("lapsed_by", "Let go by", { guest: "The guest", desk: "The desk", time: "The clock" }, opt),
      // ── its own link ──
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true, renew: { on: { column: "email", changed: true } } } } }),
      bool("link_stopped", "Link stopped", false),
      // Thirty days after the visit, so the review request and its reminder still open it.
      at("link_expires", "Link works until", { ...opt, rules: stamp({ moment: { column: "starts_at", plus: { days: 30 } } }, { columns: ["starts_at"] }) }),
      at("reviewed_at", "Reviewed", opt),
      // 1 while the visit is asked for a review and may be reviewed (`REVIEW_ASK`).
      { ref: "review_ask", type: "int", nullable: true, label: l("Asked for a review"), rules: { formula: REVIEW_ASK } },
      // Pressed "Review us on Google", through the booking's own session: the Overview's count (REV-14).
      bool("google_pressed", "Pressed the Google link", false),
      at("google_pressed_at", "Pressed the Google link at", { ...opt, rules: stamp("now", onStateBool("google_pressed")) }),
      // Whether the studio's points are on, whether the visit is to bring any, and what they are counted from.
      int("points_on", "Counts for points", { ...opt, hidden: true, rules: { personal: false, default: { from: { table: "points_rules", column: "points_on" } } } }),
      int("points_later", "Counts for points since it is done", { ...opt, hidden: true, rules: { personal: false } }),
      int("points_rated", "Counts at its rate", { ...opt, hidden: true, rules: { personal: false, default: { from: { table: "points_rules", column: "points_rated" } } } }),
      // The rate the page showed when it was booked: a rate changed in that hour still counts as it was promised.
      { ref: "points_each", type: "decimal", scale: 2, nullable: true, label: l("Points for each"), hidden: true, rules: { personal: false } },
      text("points_by", 8, "Points for", { ...opt, hidden: true, rules: { personal: false } }),
      { ref: "points_from", type: "decimal", scale: "currency", nullable: true, label: l("Points from"), hidden: true, rules: { personal: false } },
      { ref: "points_due", type: "int", nullable: true, hidden: true, label: l("Brings points"), rules: { personal: false, formula: POINTS_DUE } },
      { ref: "points_due_rated", type: "int", nullable: true, hidden: true, label: l("Brings points at its rate"), rules: { personal: false, formula: POINTS_DUE_RATED } },
      { ...money("points_base", "Points are counted from", { formula: POINTS_BASE }), hidden: true },
      ...BOOKING_LEGAL,
    ],
  },
  {
    ref: "booking_codes",
    label: l("Code on a booking"),
    labelPlural: l("Codes on bookings"),
    columns: [
      id,
      fk("booking_id", "bookings", "Booking"),
      text("typed", 40, "Typed"),
      addOnLink("code_id", "offers", "codes", "Code"),
      addOnLink("voucher_id", "offers", "vouchers", "Voucher"),
      at("removed_at", "Removed", opt),
    ],
  },
  {
    ref: "purchases",
    keep: KEPT_FOR_TAX,
    label: l("Purchase"),
    labelPlural: l("Purchases"),
    keyField: "code",
    states: PURCHASE_LIFE,
    columns: [
      id,
      int("number", "Number (running)", { ...opt, rules: { sequence: { start: 5001 } } }),
      text("code", 20, "Code", { ...opt, unique: true, rules: { format: { from: "number", prefix: "LPO-" } } }),
      text("buyer_name", NAME_MAX, "Buyer", { semantic: "name", rules: { personal: true } }),
      text("buyer_email", 254, "Buyer's e-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      fk("customer_id", "customers", "Customer", opt),
      // Who holds a pack: always the signed-in customer's own row, never what was typed above.
      text("holder_name", NAME_MAX, "Holder", { ...opt, semantic: "name", rules: { personal: true, copy: { via: "customer_id", from: "name", mode: "always" } } }),
      text("holder_email", 254, "Holder's e-mail", { ...opt, semantic: "email", rules: { copy: { via: "customer_id", from: "email", mode: "always" } } }),
      // Only the door a signed-in customer buys a pack through sets it.
      bool("customer_proved", "Made signed in or at the desk", false),
      language("language"),
      choice("state", "State", { paying: "Being paid", paid: "Paid", cancelled: "Cancelled", lapsed: "Let go" }, {
        default: "paying",
        tones: { paying: "warn", paid: "pos", cancelled: "neutral", lapsed: "neutral" },
      }),
      money("total", "Total", { rollup: { from: "purchase_lines", via: "purchase_id", sum: "amount" } }),
      { ...money("cards_sold", "Gift cards in it", { rollup: { from: "purchase_lines", via: "purchase_id", sum: "card_sum" } }), hidden: true },
      { ...money("packs_sold", "Packs in it, their price", { rollup: { from: "purchase_lines", via: "purchase_id", sum: "pack_sum" } }), hidden: true },
      ...noRateOfItsOwn(),
      money("paid", "Paid", { rollup: { from: "payments", via: "purchase_id", sum: "kept", balance: { column: "due", of: "total" }, cap: true } }),
      amount("due", "Still to pay"),
      money("refunded", "Refunded", { rollup: { from: "payments", via: "purchase_id", sum: "returned" } }),
      // Written down as given back by hand: never more than what was taken still holds after what went back online.
      { ...money("given_back", "Given back by hand", { rollup: { from: "payments", via: "purchase_id", sum: "amount", where: { column: "kind", eq: "given_back" }, balance: { column: "may_give", of: "taken_left" }, cap: true } }), hidden: true },
      { ...money("taken_left", "Taken, less refunds", { rollup: { from: "payments", via: "purchase_id", sum: "kept", where: { column: "kind", eq: "taken" } } }), hidden: true },
      { ...amount("may_give", "Can still be given back"), hidden: true },
      at("made_at", "Made", { ...opt, rules: stamp("now", "create") }),
      at("pay_until", "Pay by", { ...opt, rules: stamp({ addMinutes: { minutes: setting("hold_min") } }, "create") }),
      at("paid_at", "Paid at", { ...opt, rules: stamp("now", onState("state", "paid")) }),
      at("cancelled_at", "Cancelled at", { ...opt, rules: stamp("now", onState("state", "cancelled")) }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // Why it was cancelled and given back in full, as picked on the desk.
      choice("refund_reason", "Why it was refunded", REFUND_REASONS, opt),
      text("staff_note", 500, "Note for the studio", { ...opt, rules: { personal: true } }),
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true } } }),
      bool("link_stopped", "Link stopped", false),
      at("link_expires", "Link works until", { ...opt, rules: stamp({ addMinutes: { hours: 90 * 24 } }, "create") }),
      // Whether it sold a pack, and once paid, when (what a pack visit's withdrawal window counts from).
      int("pack_lines", "Packs in it", { ...opt, rules: { rollup: { from: "purchase_lines", via: "purchase_id", count: true, where: { column: "kind", eq: "pack" } } } }),
      { ref: "pack_paid", type: "int", default: 0, label: l("A pack, paid"), rules: { formula: { if: [{ and: [{ eq: ["state", "paid"] }, { gt: [c0("pack_lines"), 0] }] }, 1, 0] } } },
      // Its running number while it is a pack paid for, else empty: what a customer's "last pack" is told apart by.
      { ref: "pack_order", type: "int", nullable: true, label: l("Pack sale, in order"), rules: { formula: { if: [{ eq: ["pack_paid", 1] }, "number", NOTHING] } } },
      // For the confirmation e-mail: the pack's name and its visits (a purchase holds one line).
      text("pack_name", 80, "Pack", { ...opt, rules: { rollup: { from: "purchase_lines", via: "purchase_id", latest: { of: "pack_name", by: "id" } } } }),
      int("pack_uses", "Visits", { ...opt, rules: { rollup: { from: "purchase_lines", via: "purchase_id", latest: { of: "pack_uses", by: "id" } } } }),
      // The legal texts the gift card or the pack was bought under: a sale carries the right of withdrawal, always.
      ...legalVersion(),
    ],
  },
  {
    ref: "purchase_lines",
    keep: KEPT_FOR_TAX,
    label: l("Purchase line"),
    labelPlural: l("Purchase lines"),
    // Offers makes the card or the pack when the purchase is paid, and takes it back with the owner's cancel: a sale's refund
    // goes through that cancel, or a pack would stay usable (T10). `only` keeps each line to its own kind.
    postings: [
      {
        id: "card-make",
        into: { addOn: "offers", ledger: "value", action: "issue" },
        needs: "offers",
        via: "purchase_id",
        only: { column: "kind", eq: "card" },
        reserve: { on: { create: true } },
        post: { on: { to: ["paid"] } },
        reverse: { on: { to: ["cancelled", "lapsed"], from: ["paying"] } },
        map: { amount: "load_amount", to_name: "to_name", to_email: "to_email", message: "message", sender: "sender", language: "language", send_on: "send_on" },
      },
      {
        id: "card-recall",
        into: { addOn: "offers", ledger: "value", action: "recall" },
        needs: "offers",
        via: "purchase_id",
        only: { column: "kind", eq: "card" },
        post: { on: { to: ["cancelled"], from: ["paid"] } },
        map: { sale: { row: true } },
      },
      // Offers needs a link to what a pack covers, so a pack of one service and a pack of a category each post by their own link.
      {
        id: "pack-make",
        into: { addOn: "offers", ledger: "value", action: "sell-pack" },
        needs: "offers",
        via: "purchase_id",
        only: { column: "pack_what", eq: "item" },
        reserve: { on: { create: true } },
        post: { on: { to: ["paid"] } },
        reverse: { on: { to: ["cancelled", "lapsed"], from: ["paying"] } },
        map: { amount: "sale_amount", name: "pack_name", uses: "pack_uses", what: "pack_what", target: "pack_service", holder_email: { parent: "holder_email" }, holder_name: { parent: "holder_name" }, language: "language", proved: { parent: "customer_proved" }, tax_later: "tax_later", valid_days: "pack_valid_days" },
      },
      {
        id: "pack-make-category",
        into: { addOn: "offers", ledger: "value", action: "sell-pack" },
        needs: "offers",
        via: "purchase_id",
        only: { column: "pack_what", eq: "category" },
        reserve: { on: { create: true } },
        post: { on: { to: ["paid"] } },
        reverse: { on: { to: ["cancelled", "lapsed"], from: ["paying"] } },
        map: { amount: "sale_amount", name: "pack_name", uses: "pack_uses", what: "pack_what", target: "pack_category", holder_email: { parent: "holder_email" }, holder_name: { parent: "holder_name" }, language: "language", proved: { parent: "customer_proved" }, tax_later: "tax_later", valid_days: "pack_valid_days" },
      },
      {
        id: "pack-recall",
        into: { addOn: "offers", ledger: "value", action: "recall-pack" },
        needs: "offers",
        via: "purchase_id",
        only: { column: "kind", eq: "pack" },
        post: { on: { to: ["cancelled"], from: ["paid"] } },
        reverse: { on: { to: ["paid"] } },
        map: { sale: { row: true } },
      },
    ],
    columns: [
      id,
      fk("purchase_id", "purchases", "Purchase", { index: true }),
      choice("kind", "Kind", { card: "Gift card", pack: "Pack" }),
      fk("gift_amount_id", "gift_amounts", "Gift amount", { ...opt, rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      fk("pack_id", "pack_products", "Pack", { ...opt, rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      // What was sold, at what it cost then, copied from the studio's own row: a guest names the row and never a figure.
      money("load_amount", "Loaded", frozen("gift_amount_id", "amount")),
      money("sale_amount", "Sale price", frozen("pack_id", "price")),
      money("amount", "Amount", { formula: { coalesce: ["load_amount", { coalesce: ["sale_amount", 0] }] } }),
      text("pack_name", 80, "Pack", { ...opt, rules: frozen("pack_id", "name") }),
      { ref: "pack_uses", type: "int", nullable: true, label: l("Visits"), rules: frozen("pack_id", "uses") },
      { ref: "pack_what", type: "enum", enum: ["item", "category"], nullable: true, label: l("Covers"), rules: frozen("pack_id", "what") },
      // How long the pack lasts from the day it is paid, as the studio's pack said when it was bought.
      { ref: "pack_valid_days", type: "int", nullable: true, label: l("Lasts (days)"), rules: frozen("pack_id", "valid_days") },
      fk("pack_service", "services", "Service", { ...opt, rules: frozen("pack_id", "service_id") }),
      fk("pack_category", "categories", "Category", { ...opt, rules: frozen("pack_id", "category_id") }),
      { ref: "tax_later", type: "bool", nullable: true, default: false, label: l("Tax when used") },
      text("to_name", NAME_MAX, "To", { ...opt, semantic: "name", rules: { personal: true } }),
      text("to_email", 254, "To (e-mail)", { ...opt, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      // For the books: a gift card sold is owed, a pack sold is income.
      { ...money("card_sum", "Of it gift cards", { formula: { if: [{ eq: ["kind", "card"] }, c0("amount"), 0] } }), hidden: true },
      { ...money("pack_sum", "Of it packs", { formula: { if: [{ eq: ["kind", "pack"] }, c0("amount"), 0] } }), hidden: true },
      text("message", GIFT_MESSAGE_MAX, "Message", { ...opt, rules: { personal: true } }),
      text("sender", NAME_MAX, "From", { ...opt, rules: { personal: true, ...frozen("purchase_id", "buyer_name") } }),
      { ...language("language"), rules: { ...language("language").rules, ...frozen("purchase_id", "language") } },
      date("send_on", "Send on", opt),
    ],
  },
  {
    ref: "gift_amounts",
    label: l("Gift card amount"),
    labelPlural: l("Gift card amounts"),
    keyField: "amount",
    columns: [id, price("amount", "Amount", { unique: true, rules: { validation: { min: 1 } } }), int("position", "Position", { default: 0 }), bool("active", "On sale", true)],
  },
  {
    ref: "pack_products",
    label: l("Pack on sale"),
    labelPlural: l("Packs on sale"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name", { semantic: "name" }),
      price("price", "Price", { rules: { validation: { min: 1 } } }),
      int("uses", "Visits", { default: 5, rules: { validation: { min: 1, max: 100 } } }),
      fk("service_id", "services", "Covers this service", { ...opt, rules: { requiredWhen: { column: "what", in: ["item"] } } }),
      fk("category_id", "categories", "Or this category", { ...opt, rules: { requiredWhen: { column: "what", in: ["category"] } } }),
      // What Offers is told it covers: this service, or this category. The link it names must be filled.
      choice("what", "Covers", { item: "This service", category: "This category" }, { default: "item" }),
      // Three years to begin with: a shorter end often does not hold against the buyer (in Germany, for one).
      int("valid_days", "Lasts (days)", { default: 1095, rules: { validation: { min: 1, max: 1830 } } }),
      int("position", "Position", { default: 0 }),
      bool("active", "On sale", true),
    ],
  },
  {
    // What a member pays for, every period. Adminium reads a plan when someone joins and keeps the price they joined at:
    // a change of price reaches members only through Payments › Memberships, never by itself.
    ref: "membership_plans",
    label: l("Membership plan"),
    labelPlural: l("Membership plans"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name", { semantic: "name", rules: { personal: false } }),
      text("description", 200, "What it gives", { ...opt, rules: { personal: false } }),
      price("price", "Price", { rules: { validation: { min: 1 } } }),
      // Every so many days, weeks, months or years, as `period_count` says: the four Adminium bills by.
      choice("period", "Billed", PLAN_PERIODS, { default: "month" }),
      int("period_count", "Every (periods)", { default: 1, rules: { validation: { min: 1, max: 12 } } }),
      // Credits each paid period gives, as a pack Offers keeps until the period's last day. Empty: unlimited, and no
      // pack is made (a pack holds at most 50 uses). What they are good for is one service or one category.
      int("credits", "Credits per period", { ...opt, rules: { validation: { min: 1, max: PLAN_CREDITS_MAX }, requiredWhen: { column: "credits_for", in: ["item", "category"] } } }),
      choice("credits_for", "Credits are for", { item: "This service", category: "This category" }, opt),
      fk("credits_service_id", "services", "Credits for this service", { ...opt, rules: { requiredWhen: { column: "credits_for", in: ["item"] } } }),
      fk("credits_category_id", "categories", "Credits for this category", { ...opt, rules: { requiredWhen: { column: "credits_for", in: ["category"] } } }),
      // Empty: no free trial. Whether a trial needs a card, and who gets one, are the studio's memberships settings.
      int("trial_days", "Free trial (days)", { ...opt, rules: { validation: { min: 1, max: 90 } } }),
      bool("active", "On sale", true),
      // Charged once, with the first period. Empty: none.
      price("joining_fee", "Joining fee", { ...opt, rules: { validation: { min: 0.01 } } }),
      // "3 monthly payments": the membership ends after this many paid periods. Empty: until cancelled.
      int("max_periods", "Ends after (periods)", { ...opt, rules: { validation: { min: 1, max: 120 } } }),
      // A cancel takes effect at the later of the paid-through day and the end of this many periods.
      int("minimum_periods", "Minimum term (periods)", { ...opt, rules: { validation: { min: 1, max: 60 } } }),
      int("sort", "Position", { default: 0 }),
      // Offers' customer group a member is kept in while their membership counts: an offer limited to that group is a
      // member price. Empty: no member price.
      addOnLink("offers_group", "offers", "groups", "Member price group"),
      // How long before a trial without a card ends its member is written to (`outbox.ts`): three days ahead, and on
      // the morning of the last day. Fixed, and read from here because a reminder's lead is read through a link.
      { ref: "trial_notice_hours", type: "int", nullable: true, label: l("Trial notice (hours before it ends)"), rules: { formula: 72 } },
      { ref: "trial_day_hours", type: "int", nullable: true, label: l("Trial's last-day notice (hours before it ends)"), rules: { formula: 12 } },
    ],
  },
  {
    // The services a plan covers: what its members may book when a service is members-only (the members' door).
    ref: "plan_services",
    label: l("Service a plan covers"),
    labelPlural: l("Services plans cover"),
    unique: [["plan_id", "service_id"]],
    columns: [id, fk("plan_id", "membership_plans", "Membership plan"), fk("service_id", "services", "Service")],
  },
  {
    // One row per membership: Adminium's mirror of its own record, written only by Adminium (`memberships` in the
    // manifest names every such column). Staff keep a note; the rest is copied from the plans and worked out.
    ref: "memberships",
    label: l("Membership"),
    labelPlural: l("Memberships"),
    keyField: "email",
    indexes: [["customer_id"], ["status"]],
    // A member is in the plan's Offers group while the membership counts, and out of it when it stops. A move to a plan
    // with another group (or none) while it counts moves them with it: Adminium gives the old group back, as it was
    // posted, and posts the new one (`onChange`, Adminium 0.4.0-rc.15).
    postings: [
      {
        id: "member-price",
        into: { addOn: "offers", ledger: "value", action: "group-member" },
        needs: "memberships",
        only: { column: "offers_group", set: true },
        post: { on: { column: "counts", in: [1] } },
        reverse: { on: { column: "counts", in: [0], from: [1] } },
        map: { group: "offers_group", email: "email" },
        onChange: "repost",
      },
    ],
    columns: [
      id,
      fk("customer_id", "customers", "Customer"),
      // Empty once the person is erased.
      text("email", 254, "E-mail", { ...opt, semantic: "email" }),
      fk("plan_id", "membership_plans", "Plan"),
      // A plan change booked for the next renewal, or an upgrade waiting for its difference to be paid.
      fk("next_plan_id", "membership_plans", "Next plan", opt),
      choice("status", "Status", MEMBER_STATUSES, { default: "pending", tones: MEMBER_TONES }),
      // The last day paid for, on the studio's calendar.
      date("paid_through", "Paid up to", opt),
      at("renews_at", "Renews", opt),
      at("trial_ends_at", "Trial ends", opt),
      at("pauses_at", "Pauses from", opt),
      at("price_moves_at", "New price from", opt),
      choice("way", "Pays with", MEMBER_WAYS, { default: "provider" }),
      // The legal texts the member joined under, when they accepted them, and their ask to start within the 14 days.
      text("legal_version", 40, "Legal texts version", opt),
      at("terms_accepted_at", "Terms accepted", opt),
      bool("early_start", "Asked to start within the withdrawal period", false),
      text("staff_note", 500, "Note for the studio", { ...opt, rules: { personal: true } }),
      at("joined_at", "Joined", { ...opt, role: "created_at", rules: stamp("now", "create") }),
      // The plan in force, as each period's credits and the member price read it.
      text("plan_name", 80, "Plan name", { ...opt, rules: { personal: false, ...planCopy("name") } }),
      { ref: "credits", type: "int", nullable: true, label: l("Credits per period"), rules: planCopy("credits") },
      { ref: "credits_for", type: "enum", enum: ["item", "category"], nullable: true, label: l("Credits are for"), rules: planCopy("credits_for") },
      fk("credits_service_id", "services", "Credits for this service", { ...opt, rules: planCopy("credits_service_id") }),
      fk("credits_category_id", "categories", "Credits for this category", { ...opt, rules: planCopy("credits_category_id") }),
      // Offers' group, by its id (a copy holds no link of its own into an add-on).
      { ref: "offers_group", type: "int", nullable: true, label: l("Member price group"), rules: planCopy("offers_group") },
      // The plan a change waits for, as the period that brings it in reads it.
      text("next_plan_name", 80, "Next plan name", { ...opt, rules: { personal: false, ...nextPlanCopy("name") } }),
      // 1 while the membership counts for the member price: in a trial, paid, past due or ending. A past-due member
      // keeps it while Adminium's rule keeps them in; a lapsed, paused, ended or unfinished one never has it.
      { ref: "counts", type: "int", nullable: true, label: l("Counts as a member"), rules: { formula: { if: [{ or: COUNTING.map((status) => ({ eq: ["status", status] })) }, 1, 0] } } },
      // 1 once the membership began (a period paid or a trial started), else empty: an unfinished sign-up that Adminium
      // ends is never told its membership ended.
      { ref: "began", type: "int", nullable: true, label: l("Began"), rules: { formula: { if: [{ and: [{ isNull: "paid_through" }, { isNull: "trial_ends_at" }] }, NOTHING, 1] } } },
      // 1 when the member accepted a published version of the legal texts, else empty ("0": the studio's own texts from
      // its settings, which have no version): what the welcome's version line reads.
      { ref: "legal_versioned", type: "int", nullable: true, label: l("Accepted a published version"), rules: { formula: { if: [{ or: [{ isNull: "legal_version" }, { eq: ["legal_version", "0"] }] }, NOTHING, 1] } } },
      // The language the member's mails are written in: their customer row's when they joined.
      { ref: "language", type: "text", maxLength: 16, nullable: true, label: l("Language"), rules: { copy: { via: "customer_id", from: "language", mode: "always" } } },
      // 1 when the member asked to start within the withdrawal period, else empty: what the welcome's legal lines read.
      { ref: "early_asked", type: "int", nullable: true, label: l("Asked to start early"), rules: { formula: { if: [{ eq: ["early_start", true] }, 1, NOTHING] } } },
    ],
  },
  {
    // One row per period paid or owed, written only by Adminium: a period of the plan, the difference of an upgrade
    // at once, or the joining fee. Paid through the app's own payable (`payments.ts`). What the pack needs is copied
    // from the membership when the period is written, so a later change of plan never changes a period's credits.
    ref: "membership_periods",
    label: l("Membership payment"),
    labelPlural: l("Membership payments"),
    keyField: "code",
    indexes: [["membership_id", "starts_on"]],
    postings: PERIOD_POSTINGS,
    columns: [
      id,
      int("number", "Number (running)", { ...opt, rules: { sequence: { start: 1001 } } }),
      text("code", 20, "Code", { ...opt, unique: true, rules: { format: { from: "number", prefix: "MP-" } } }),
      fk("membership_id", "memberships", "Membership"),
      choice("kind", "Kind", PERIOD_KINDS, { default: "period" }),
      // Its first and last day, on the studio's calendar.
      date("starts_on", "From"),
      date("ends_on", "To"),
      { ref: "amount", type: "decimal", scale: "currency", default: 0, label: l("Amount") },
      { ref: "due", type: "decimal", scale: "currency", default: 0, label: l("Still to pay") },
      choice("state", "Payment state", PERIOD_STATES, { default: "due", tones: PERIOD_TONES }),
      at("made_at", "Made", { ...opt, rules: stamp("now", "create") }),
      // Who the pack is made for, and the plan it pays for: named by Adminium when it writes the period, and its
      // credits copied from that plan then, so a later edit of the plan never changes a period's credits.
      text("holder_email", 254, "Holder's e-mail", { ...opt, semantic: "email", rules: memberCopy("email") }),
      fk("plan_id", "membership_plans", "Plan", opt),
      text("plan_name", 80, "Plan name", { ...opt, rules: { personal: false, ...periodPlanCopy("name") } }),
      { ref: "credits", type: "int", nullable: true, label: l("Credits per period"), rules: periodPlanCopy("credits") },
      { ref: "credits_for", type: "enum", enum: ["item", "category"], nullable: true, label: l("Credits are for"), rules: periodPlanCopy("credits_for") },
      fk("credits_service_id", "services", "Credits for this service", { ...opt, rules: periodPlanCopy("credits_service_id") }),
      fk("credits_category_id", "categories", "Credits for this category", { ...opt, rules: periodPlanCopy("credits_category_id") }),
      // The credits of the plan the member holds while the period is written: what an upgrade's difference adds to.
      { ref: "held_credits", type: "int", nullable: true, label: l("Credits held before"), rules: memberCopy("credits") },
      { ref: "pack_uses", type: "int", nullable: true, label: l("Credits it gives"), rules: { formula: PACK_USES } },
      { ref: "pack_route", type: "int", nullable: true, label: l("Which pack it makes"), rules: { formula: PACK_ROUTE } },
      // 1 while its money stands: paid, or disputed and not lost yet. What its pack is made on.
      { ref: "credited", type: "int", nullable: true, label: l("Its credits stand"), rules: { formula: { if: [{ or: [{ eq: ["state", "paid"] }, { eq: ["state", "disputed"] }] }, 1, 0] } } },
      // How the member paid, and where the membership stood, when the period was written; and the member's language.
      // What the pay link's mail reads: a pay-link member's period, never one of a sign-up still open.
      choice("way", "Pays with", MEMBER_WAYS, { nullable: true, rules: memberCopy("way") }),
      choice("member_status", "Membership status then", MEMBER_STATUSES, { nullable: true, rules: memberCopy("status") }),
      { ref: "language", type: "text", maxLength: 16, nullable: true, label: l("Language"), rules: memberCopy("language") },
      ...noRateOfItsOwn(),
    ],
  },
  {
    // Money in and out, as Hotel keeps it: for a booking, a purchase or a membership's period (cT10).
    ref: "payments",
    keep: KEPT_FOR_TAX,
    label: l("Payment"),
    labelPlural: l("Payments"),
    // A gift card paying a deposit (R2): it pays what is due when the row is made. A late cancel or a no-show keeps it (cQ31).
    postings: [
      {
        id: "card",
        into: { addOn: "offers", ledger: "value", action: "spend" },
        needs: "offers",
        via: "booking_id",
        only: { column: "card_code", set: true },
        post: { on: { create: true } },
        reverse: { on: { column: "gives_back", in: [1] } },
        map: { card: "card_id", due: { parent: "pay_due" }, amount: "amount", balance_after: "card_balance_after" },
      },
    ],
    columns: [
      id,
      // Money names what it was paid for: a payment of nothing is refused, and money given back of nothing.
      fk("booking_id", "bookings", "Booking", { ...opt, index: true, rules: { requiredWhen: { column: "of_nothing", in: [1] } } }),
      fk("purchase_id", "purchases", "Purchase", { ...opt, index: true }),
      // A membership's period, paid through its pay link or charged by the payment service: written by Adminium.
      fk("period_id", "membership_periods", "Membership payment", opt),
      choice("kind", "Kind", { taken: "Taken", given_back: "Given back" }, { default: "taken" }),
      { ref: "of_nothing", type: "int", nullable: true, hidden: true, label: l("Names nothing"), rules: { formula: { if: [{ and: [{ isNull: "booking_id" }, { isNull: "purchase_id" }, { isNull: "period_id" }] }, 1, 0] } } },
      // Empty only until Offers says what a gift card paid, inside the same save.
      { ref: "amount", type: "decimal", scale: "currency", nullable: true, label: l("Amount"), rules: { validation: { min: 0.01 }, requiredWhen: { column: "method", in: ["online", "cash", "card"] } } },
      choice("method", "Method", { online: "Online", gift_card: "Gift card", cash: "Cash", card: "Card" }, { default: "online" }),
      at("paid_at", "Paid at", { default: "now" }),
      text("payment_ref", 64, "Payment reference", { ...opt, unique: true }),
      text("provider", 40, "Paid through", opt),
      text("currency", 3, "Currency", opt),
      // The whole code as typed or `held:<id>`: read by no page and no role.
      text("card_code", 64, "Card code", { ...opt, rules: { requiredWhen: { column: "method", in: ["gift_card"] } } }),
      { ref: "card_id", type: "int", nullable: true, label: l("Gift card"), rules: { addOnLink: { addOn: "offers", table: "gift_cards" }, lookup: { from: "card_code", table: { addOn: "offers", table: "gift_cards" }, column: "code", where: [{ column: "status", eq: "active" }], held: "recipient_email" } } },
      amount("card_balance_after", "Left on the card"),
      // What went back of it, a running total Adminium writes.
      price("refunded", "Refunded", { default: 0 }),
      // What went back of a sale's payment, by its cancel or by a refund on the desk (`purchase_refunds`): never more than was paid.
      money("refund_rows", "Refunded with its sale", { rollup: { from: "purchase_refunds", via: "payment_id", sum: "counted", balance: { column: "refund_left", of: "amount" }, cap: true } }),
      { ...amount("refund_left", "Can still be refunded"), hidden: true },
      money("card_part", "Paid by gift card", { formula: { if: [{ eq: ["method", "gift_card"] }, c0("amount"), 0] } }),
      // What the row holds: a row of money given back counts against the booking, whatever way it went.
      money("online_part", "Paid online", { formula: { if: [{ or: [{ eq: ["method", "online"] }, { eq: ["method", "gift_card"] }] }, "kept", 0] } }),
      money("kept", "Kept", { formula: { if: [{ eq: ["kind", "given_back"] }, { sub: [0, c0("amount")] }, { sub: [c0("amount"), WENT_BACK] }] } }),
      money("returned", "Given back", { formula: { if: [{ eq: ["kind", "given_back"] }, c0("amount"), WENT_BACK] } }),
      // For the books: a sale's refund rows stand there with their own day, and this beside them.
      { ...money("went_elsewhere", "Given back with no refund row", { formula: WENT_ELSEWHERE }), hidden: true },
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  {
    // Money given back of a sale or a membership's payment. Adminium writes one when a sale is cancelled, which takes the
    // card or the pack back; the desk writes one for a part of the money, for a sale cancelled already, and for a period.
    // Adminium then asks the payment service for it.
    ref: "purchase_refunds",
    keep: KEPT_FOR_TAX,
    label: l("Refund of a sale"),
    labelPlural: l("Refunds of sales"),
    columns: [
      id,
      fk("payment_id", "payments", "Payment", { index: true }),
      choice("method", "Method", { online: "Online", gift_card: "Gift card", cash: "Cash", card: "Card" }, { rules: frozen("payment_id", "method") }),
      { ref: "amount", type: "decimal", scale: "currency", label: l("Amount"), rules: { validation: { min: 0.01 } } },
      choice("reason", "Reason", REFUND_REASONS, opt),
      // Of what was taken at the studio: how it was handed back. Empty for a refund the payment service sends.
      choice("given_as", "Given back as", { cash: "Cash", card: "Card" }, opt),
      // Money paid online, or by a gift card, goes back the way it came, whatever somebody writes here: the books would look for it in the drawer.
      {
        ref: "not_by_hand",
        type: "int",
        nullable: true,
        hidden: true,
        label: l("Given back as does not fit"),
        rules: {
          formula: { if: [{ or: [{ eq: ["method", "cash"] }, { eq: ["method", "card"] }] }, 0, { if: [{ isNull: "given_as" }, 0, 1] }] },
          validation: { not: { from: 1, to: 1, say: NOT_BY_HAND } },
        },
      },
      bool("automatic", "Refunded automatically", false),
      choice("refund_state", "Refund", { asked: "Asked", pending: "On its way", done: "Refunded", "not-sent": "Not sent" }, opt),
      text("provider_ref", 255, "Refund reference", opt),
      money("counted", "Counted", { formula: { if: [{ eq: ["refund_state", "not-sent"] }, 0, "amount"] } }),
      // When a refund asked of the payment service was done: another day than it was asked, sometimes.
      at("refund_done_at", "Refund done", { ...opt, rules: stamp("now", { column: "refund_state", values: ["done"] }) }),
      at("made_at", "Made", { ...opt, rules: stamp("now", "create") }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  WITHDRAWALS,
  {
    // The outbox: one row per e-mail. T15 writes the kinds and templates; the review request and its reminder are two of them (cT7).
    ref: "messages",
    label: l("Message"),
    labelPlural: l("E-mails and texts"),
    keyField: "kind",
    columns: [
      id,
      choice("kind", "Kind", MESSAGE_KINDS),
      // `held`: a cancellation's receipt past the day's cap (Adminium 0.3.86 `dailyCap`), kept until staff let it go.
      choice("status", "Status", { queued: "Going out", sent: "Sent", failed: "Not sent", skipped: "Skipped", held: "Held: today's limit reached" }, {
        default: "queued",
        tones: { queued: "info", sent: "pos", failed: "danger", skipped: "neutral", held: "warn" },
      }),
      text("to_address", 254, "Sent to", { ...opt, semantic: "email" }),
      // Adminium writes it as it sends, in the language the mail was written in.
      text("language", 16, "Language", opt),
      fk("booking_id", "bookings", "Booking", opt),
      fk("purchase_id", "purchases", "Purchase", opt),
      fk("waitlist_id", "waitlist", "Waiting-list entry", opt),
      fk("customer_id", "customers", "Customer", opt),
      // The receipt of a "Cancel a contract", to the address the person typed.
      fk("withdrawal_id", "withdrawals", "Cancellation", opt),
      // A member's mails: the membership, and the period a pay link or an upgrade is about.
      fk("membership_id", "memberships", "Membership", opt),
      fk("period_id", "membership_periods", "Membership payment", opt),
      at("due_at", "Due", opt),
      at("created_at", "Created", { ...opt, role: "created_at", rules: stamp("now", "create") }),
      at("sent_at", "Sent", opt),
      text("error", 500, "What went wrong", opt),
      text("repeat_key", 64, "Resend key", opt),
      // For a text: Adminium's one code for how it stands (`sent`, `no-consent`, `not-set-up`, …), beside the sentence in `error`.
      text("text_reason", 48, "Text outcome", opt),
      // The old time, for "your visit moved" (FIL-10).
      text("was", 1000, "As it was", opt),
      choice("skip_reason", "Why it was skipped", {
        overtaken: "A later e-mail took its place",
        paid: "Paid",
        void: "Void",
        "no-longer-needed": "No longer needed",
        "by-hand": "Skipped by hand",
      }, opt),
    ],
  },
];

/** A stamp written when a yes/no column becomes yes (a value trigger fires on a create too). */
function onStateBool(column: string) {
  return { column, values: [true] };
}

export const TABLE_REFS = TABLES.map((t) => t.ref);
