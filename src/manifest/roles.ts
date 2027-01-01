/**
 * Who may do what, enforced by Adminium on every read and write (plan §7).
 *
 *   owner       everything in the app: prices, settings, refunds, reviews,
 *               finding and erasing a person. Not the payment switch or the
 *               Google and Microsoft apps: those are whoever manages them in
 *               Adminium (ACC-12).
 *   front-desk  the desk's screens only. Every booking, client and waiting
 *               guest, with prices and what was paid (cQ24). Books, moves,
 *               cancels, marks the day's steps, lets a time go, sends deposit
 *               links. Reads the plans and every member and their payments,
 *               and takes the member panel's front-desk actions. Never a price
 *               change, a refund, settings, an export, or a review's state.
 *   refunds     the right to give money back, given beside another role: the
 *               desk's Sales screen and a visit's refund. Nothing else.
 *   specialist  the desk's screens only, their OWN rows only: their bookings
 *               without money, e-mail or phone; those clients' names and
 *               staff notes; their own team row, hours, days off and time off.
 *
 * The desk shows or hides a control from the person's grants, but these lists
 * are what refuse the write. One plain read from another role would lift a
 * row limit, so a specialist holds this role and no other.
 */
import { PAGE_REFS } from "./pages.ts";
import { TABLE_REFS, TABLES } from "./tables.ts";

const grant = (table: string, ...actions: string[]) => actions.map((action) => `table:@${table}:${action}`);
const view = (page: string) => `page:@${page}:view`;
const pii = (table: string) => `table:@${table}:read_pii`;

/** The columns of a table Adminium decides: no role types them. */
const decided = (ref: string): Set<string> =>
  new Set(
    TABLES.find((t) => t.ref === ref)!
      .columns.filter((c) => {
        const rules = c.rules ?? {};
        return c.ref === "id" || ["rollup", "formula", "copy", "stamp", "sequence", "format", "code"].some((rule) => rules[rule] !== undefined);
      })
      .map((c) => c.ref),
  );
const typed = (ref: string, ...leaveOut: string[]): string[] =>
  TABLES.find((t) => t.ref === ref)!
    .columns.map((c) => c.ref)
    .filter((c) => !decided(ref).has(c) && !leaveOut.includes(c));
const allBut = (ref: string, ...leaveOut: string[]): string[] =>
  TABLES.find((t) => t.ref === ref)!
    .columns.map((c) => c.ref)
    .filter((c) => !leaveOut.includes(c));

/** What on a booking is the guest's, the guard's or an add-on's: no member of staff types it. */
export const NOT_TYPED_ON_A_BOOKING = [
  "specialist_told_at",
  // Whether points are kept: the program's row, or the rule once it is done; and the rate the page showed the guest.
  "points_on",
  "points_later",
  "points_rated",
  "points_each",
  "points_by",
  "points_from",
  // What is still owed, and what can still be given back: the payments' to work out.
  "balance",
  "may_give",
  "made_proved",
  "card_paid",
  "no_review_request",
  // The guest's own yes to texts: staff never tick it for them.
  "texts_ok",
  "picked_by_anyone",
  "door",
  "customer_proved",
  "deposits_then",
  "discount",
  "line_discount",
  "pay_due",
  "pay_started",
  "late_cancel",
  "revision",
  "reviewed_at",
  "google_pressed",
  // The customer's own tick: staff never give it for them.
  "early_start",
  // The legal texts it was made under: Adminium's, written once (the newest for a booking the desk makes).
  "legal_version",
  "terms_accepted_at",
  "legal_assumed",
];

/** What a specialist may never read of a booking: money, and how to reach the customer (§7). */
export const NOT_THE_SPECIALISTS = [
  "given_back",
  "taken_left",
  "may_give",
  "books_total",
  "service_rate",
  "tax_rate",
  "books_tax",
  "books_net",
  "paid_online",
  "shown_paid",
  "rest_at_studio",
  "made_proved",
  "card_paid",
  "no_review_request",
  "texts_ok",
  "text_reminds",
  "price",
  "pay_mode",
  "deposit",
  "ask_online",
  "who_hidden",
  "door",
  "deposits_then",
  "gives_back",
  "service_pays",
  "points_base",
  "door_fits",
  "discount",
  "line_discount",
  "net_price",
  "asked",
  "paid",
  "balance",
  "pay_due",
  "refunded",
  "deposit_link",
  "link_until",
  "pay_started",
  "pay_until",
  "email",
  "phone",
  "proved_by",
  "client_key",
  "link_token",
  "link_expires",
  "link_stopped",
  // Money, and what the customer bought.
  "owed_back",
];
export const SPECIALIST_BOOKING_READS = allBut("bookings", ...NOT_THE_SPECIALISTS);

/** The reviews Forms & surveys keeps. */
const REVIEWS_READ = [
  { addOn: "forms", table: "reviews", actions: ["read"] },
  { addOn: "forms", table: "review_totals", actions: ["read"] },
];
const REVIEWS_MODERATE = [
  { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
  { addOn: "forms", table: "review_totals", actions: ["read"] },
];

/**
 * A client's packs and gift cards, as the desk's panel shows them: never a whole code or a card's link. Whose they are is
 * their address, which Adminium masks for a role that may not read personal details: without it no pack is anybody's.
 */
export const VOUCHER_READS = ["id", "code_last4", "public_name", "worth", "what", "points_spent", "uses_total", "uses_taken", "uses_left", "holder_email", "holder_key", "holder_name", "status", "expires_on", "issued_at"];
export const GIFT_CARD_READS = ["id", "kind", "label", "owner_email", "owner_key", "status", "opening", "taken", "balance", "expires_on", "recipient_name", "recipient_email", "sender_name", "send_on", "issued_at"];
/** What a card or a pack sold here has left, by the line that sold it: what a refund of the sale looks at. */
export const SOLD_VOUCHER_READS = ["id", "status", "uses_total", "uses_taken", "uses_left", "sale_table", "sale_row"];
export const SOLD_CARD_READS = ["id", "status", "balance", "source_table", "source_row"];
/** The owner's: the client panel's, and what a refund looks at. */
const OWNER_OFFERS_READ = [
  { addOn: "offers", table: "vouchers", actions: ["read", "read_pii"], limit: { readable: [...new Set([...VOUCHER_READS, ...SOLD_VOUCHER_READS])] } },
  { addOn: "offers", table: "gift_cards", actions: ["read", "read_pii"], limit: { readable: [...new Set([...GIFT_CARD_READS, ...SOLD_CARD_READS])] } },
];
const OFFERS_READ = [
  { addOn: "offers", table: "vouchers", actions: ["read", "read_pii"], limit: { readable: VOUCHER_READS } },
  { addOn: "offers", table: "gift_cards", actions: ["read", "read_pii"], limit: { readable: GIFT_CARD_READS } },
];

/**
 * A client's points on their panel, and the program's own rules, which the owner's desk keeps for the guest pages
 * (`points_rules`): read, never changed. Who joins, swaps or leaves is the customer, on their own page.
 */
const POINTS_READ = [
  { addOn: "offers", table: "settings", actions: ["read"], limit: { readable: ["points_state", "points_by", "points_each", "points_from", "points_months", "points_warn_days", "points_terms"] } },
  { addOn: "offers", table: "points_members", actions: ["read", "read_pii"], limit: { readable: ["id", "name", "email", "state", "merged_into", "forgotten", "balance", "ever", "level_id"] } },
  { addOn: "offers", table: "points_levels", actions: ["read"], limit: { readable: ["id", "name", "from_points"] } },
];

/**
 * A gift card's whole code is the card: whoever reads it can spend it. A guest's typed code stays in the row that paid with it,
 * and no role reads that column, the owner's included. A code typed on a booking is the same (`typed`).
 * `went_elsewhere` is Adminium's alone, for the books: no screen shows it.
 */
export const PAYMENT_READS = allBut("payments", "card_code", "went_elsewhere");
export const BOOKING_CODE_READS = allBut("booking_codes", "typed");

/** What staff say when they make a booking, and never change afterwards: that they told the guest about the review e-mail. */
export const TOLD_AT_BOOKING = ["told_reviews"];

/** What the desk writes when it makes a booking. The state's moves are held to the table's own. */
const DESK_BOOKING_MAKES = typed("bookings", ...NOT_TYPED_ON_A_BOOKING);
/**
 * What it may change afterwards. Never the service (it would copy a new price and deposit), who the customer is, whether money
 * is asked, or the waiting-list row: those are fixed when the booking is made (MON-2, L2a-F13).
 */
const DESK_BOOKING_WRITES = DESK_BOOKING_MAKES.filter((c) => !["service_id", "customer_id", "ask_online", "deposit_link", "waitlist_id", "channel", ...TOLD_AT_BOOKING].includes(c));

/**
 * "Cancel a contract": made only by the customer's own door, kept by law, never deleted. Staff link it to what it
 * is about and mark it checked; nothing the customer typed is ever written.
 */
const WITHDRAWAL_LIMITS = { writable: ["booking_id", "purchase_id", "membership_id", "checked", "staff_note"] };

/**
 * Memberships: Adminium makes, moves and ends a member row and writes every period, through its own panel and the
 * actions it gives by right (`memberships:@:manage`). Staff write a note on a member and nothing else of either table.
 */
const MEMBER_TABLES = ["memberships", "membership_periods"];
const MEMBER_LIMITS = { memberships: { writable: ["staff_note"] } };

/**
 * A sale by hand, on the dashboard: who bought it, what, and for whom. What it costs, what is due and when it was paid
 * are Adminium's, and what was sold stays as it was once it is written.
 */
const PURCHASE_LIMITS = {
  purchases: { creatable: ["buyer_name", "buyer_email", "customer_id", "language", "client_key", "staff_note"], writable: ["state", "refund_reason", "buyer_name", "buyer_email", "customer_id", "language", "staff_note", "link_stopped"] },
  purchase_lines: { creatable: ["purchase_id", "kind", "gift_amount_id", "pack_id", "to_name", "to_email", "message", "send_on"], writable: ["to_name", "to_email", "message", "send_on"] },
};

/** A refund asked on the desk: of which payment, how much and why. How it stands is Adminium's to write. */
const REFUND_LIMITS = { creatable: ["payment_id", "amount", "reason", "given_as", "client_key"] };

/** What a refund looks at: who bought what, for whom, what it cost and how it stands. Never the studio's notes, a card's message or where it was sent.
 * `due` is what Adminium asks for before it shows a payment and what of it can go back. */
const REFUND_READS = {
  purchases: { readable: ["id", "code", "buyer_name", "buyer_email", "state", "total", "due", "paid", "refunded", "refund_reason", "pack_name", "made_at", "paid_at", "cancelled_at"] },
  purchase_lines: { readable: ["id", "purchase_id", "kind", "amount", "pack_name", "to_name"] },
  memberships: { readable: ["id", "email", "plan_name", "status"] },
  membership_periods: { readable: ["id", "code", "membership_id", "kind", "state", "amount", "due", "holder_email", "plan_name", "starts_on", "ends_on"] },
};

/** Records of money and of what was sent: nobody deletes them. */
const NO_DELETE = ["messages", "payments", "bookings", "purchases", "purchase_lines", "purchase_refunds", "calendar_busy"];
/** A table no role opens: the desk reads busy blocks through the sync's own route (T08). */
const CLOSED = ["calendar_busy"];

export const ROLES = [
  {
    key: "owner",
    name: "Owner",
    permissions: [
      "app:@:staff",
      ...TABLE_REFS.filter((table) => !CLOSED.includes(table)).flatMap((table) =>
        table === "membership_periods"
          ? grant(table, "read")
          : // A payment is made and stays as it was: what is wrong is put right by the next, money given back too. So is a refund.
            table === "payments" || table === "purchase_refunds"
            ? grant(table, "read", "create")
          : table === "withdrawals" || table === "memberships"
            ? grant(table, "read", "update")
            : NO_DELETE.includes(table)
              ? grant(table, "read", "create", "update")
              : grant(table, "read", "create", "update", "delete"),
      ),
      ...["bookings", "customers", "waitlist", "purchases", "purchase_lines", "messages", "team", "withdrawals", ...MEMBER_TABLES].flatMap((table) => [pii(table), ...grant(table, "export")]),
      // Every member's panel: pause, resume, cancel, change a plan, take a desk payment. Refunds and the studio's
      // memberships settings stay with whoever manages payments in Adminium.
      "memberships:@:manage",
      ...PAGE_REFS.flatMap((page) => [view(page), `page:@${page}:edit`]),
      "privacy:@:people",
      // This studio's own legal texts and business, in Studio › Legal texts (Adminium 0.3.86): never another install's.
      "legal:@:edit",
      "payments:@:refund",
      "addOn:holiday-calendars:settings",
      // Anyone's calendar: connect, send or copy a link, disconnect (§7).
      "accounts:@:connect",
      "accounts:@:send-link",
      "accounts:@:disconnect",
      // A guest's reply to a reminder ("running ten minutes late"), read and answered on Adminium's Texts page.
      "texts:@:read",
      "texts:@:reply",
    ],
    limits: {
      bookings: {
        writable: DESK_BOOKING_WRITES,
        creatable: DESK_BOOKING_MAKES,
        creatableValues: { state: ["booked", "paying", "offered"], channel: ["desk"], lapsed_by: ["desk"], cancelled_by: ["studio"] },
        writableValues: { lapsed_by: ["desk"], cancelled_by: ["studio"] },
      },
      // Money is recorded by the payment itself, or by hand as cash or a card at the studio.
      payments: {
        readable: PAYMENT_READS,
        creatable: ["booking_id", "purchase_id", "kind", "amount", "method", "paid_at", "client_key"],
        creatableValues: { method: ["cash", "card"] },
      },
      purchase_refunds: REFUND_LIMITS,
      ...PURCHASE_LIMITS,
      booking_codes: { readable: BOOKING_CODE_READS, creatable: ["booking_id", "typed"], writable: ["removed_at"] },
      withdrawals: WITHDRAWAL_LIMITS,
      ...MEMBER_LIMITS,
    },
    // The member groups a plan's price list goes to, picked on the plan form.
    tables: [...REVIEWS_MODERATE, ...OWNER_OFFERS_READ, ...POINTS_READ, { addOn: "offers", table: "groups", actions: ["read"] }],
  },
  {
    key: "front-desk",
    name: "Front desk",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...["bookings", "customers", "waitlist", "messages", "team", "withdrawals", ...MEMBER_TABLES].flatMap(pii),
      ...[
        "settings",
        "opening_hours",
        "closures",
        "categories",
        "services",
        "team",
        "team_services",
        "team_hours",
        "time_off",
        "bookings",
        "booking_codes",
        "customers",
        "waitlist",
        "payments",
        "purchases",
        "purchase_lines",
        "gift_amounts",
        "pack_products",
        "messages",
        "membership_plans",
        "plan_services",
        "points_rules",
        ...MEMBER_TABLES,
      ].flatMap((table) => grant(table, "read")),
      ...grant("bookings", "create", "update"),
      ...grant("customers", "create", "update"),
      ...grant("waitlist", "update"),
      // "Cancellations to check" on Today: read, link and mark checked.
      ...grant("withdrawals", "read", "update"),
      // Sends a connect link to the address on the row; never copies one, never disconnects (cQ12).
      "accounts:@:send-link",
      // Members: the panel's actions the front desk is given, and a note on a member.
      "memberships:@:manage",
      ...grant("memberships", "update"),
    ],
    limits: {
      bookings: {
        writable: DESK_BOOKING_WRITES,
        creatable: DESK_BOOKING_MAKES,
        creatableValues: { state: ["booked", "paying", "offered"], channel: ["desk"], lapsed_by: ["desk"], cancelled_by: ["studio"] },
        writableValues: { lapsed_by: ["desk"], cancelled_by: ["studio"] },
      },
      // Never `email` on a customer who exists: it is what they sign in with, so changing it would hand over their account.
      customers: { writable: ["name", "phone", "language", "review_requests", "staff_note"], creatable: ["name", "email", "phone", "language", "staff_note"] },
      waitlist: { writable: ["state"], writableValues: { state: ["closed"] } },
      team: { readable: allBut("team", "email") },
      payments: { readable: PAYMENT_READS },
      booking_codes: { readable: BOOKING_CODE_READS },
      withdrawals: WITHDRAWAL_LIMITS,
      ...MEMBER_LIMITS,
    },
    tables: [...REVIEWS_READ, ...OFFERS_READ, ...POINTS_READ],
  },
  {
    // The right to give money back, which the owner gives to somebody beside their own role: the desk's Sales screen, and a
    // visit's refund. Nothing else of the studio.
    key: "refunds",
    name: "Refunds",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...["purchases", "purchase_lines", "memberships", "membership_periods"].flatMap(pii),
      ...["settings", "purchases", "purchase_lines", "payments", "purchase_refunds", "memberships", "membership_periods"].flatMap((table) => grant(table, "read")),
      ...grant("purchases", "update"),
      // Never a payment, not even one of money given back: a row that leaves out its kind is money taken.
      ...grant("purchase_refunds", "create"),
      "payments:@:refund",
    ],
    limits: {
      ...REFUND_READS,
      purchases: { ...REFUND_READS.purchases, writable: ["state", "refund_reason"], writableValues: { state: ["cancelled"] } },
      payments: { readable: PAYMENT_READS },
      purchase_refunds: REFUND_LIMITS,
    },
    tables: [
      { addOn: "offers", table: "vouchers", actions: ["read"], limit: { readable: SOLD_VOUCHER_READS } },
      { addOn: "offers", table: "gift_cards", actions: ["read"], limit: { readable: SOLD_CARD_READS } },
    ],
  },
  {
    key: "specialist",
    name: "Specialist",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...["bookings", "customers"].flatMap(pii),
      ...["settings", "opening_hours", "closures", "categories", "services", "team", "team_services", "team_hours", "time_off", "bookings", "customers"].flatMap((table) => grant(table, "read")),
      ...grant("bookings", "update"),
      ...grant("time_off", "create", "delete"),
      // Their own calendar. Connecting asks for update on the row, so they hold it on their own row, and may write none of it.
      ...grant("team", "update"),
      "accounts:@:connect",
      "accounts:@:disconnect",
    ],
    limits: {
      bookings: {
        rows: { read: { reach: "own" }, update: { reach: "own" } },
        readable: SPECIALIST_BOOKING_READS,
        writable: ["state"],
        writableValues: { state: ["arrived", "done", "no_show"] },
        writableFrom: { state: ["booked", "arrived"] },
      },
      customers: { rows: { read: { reach: "own" } }, readable: ["id", "name", "staff_note"] },
      // `writable` takes at least one column: the key, which nobody can change.
      team: { rows: { read: { reach: "own" }, update: { reach: "own" } }, readable: allBut("team", "user_id"), writable: ["id"] },
      team_hours: { rows: { read: { reach: "own" } } },
      team_services: { rows: { read: { reach: "own" } } },
      time_off: { rows: { read: { reach: "own" }, delete: { reach: "own" } }, creatable: ["team_id", "starts_at", "ends_at", "why"] },
      // Their own days off. The studio's closures reach them through the free times (a departure from §7's "read": a row
      // of this table may name a colleague's holiday).
      closures: { rows: { read: { reach: "own" } }, readable: ["id", "team_id", "from_date", "to_date", "name", "active"] },
      services: { readable: ["id", "name", "category_id", "minutes", "buffer_min", "active", "position"] },
      categories: { readable: ["id", "name", "icon", "position"] },
      settings: { readable: ["id", "studio_name", "grid_min", "cancel_hours", "event_detail"] },
    },
  },
];
