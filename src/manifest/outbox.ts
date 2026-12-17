/**
 * The studio's e-mails: the `messages` table is the outbox, one row per mail,
 * and the desk's "E-mails sent" lists them.
 *
 *   booked            a booking with nothing paid online (pay at the studio);
 *   deposit_receipt   a booking whose money landed: what was paid, what is left;
 *   deposit_link      the desk booked it and asks for the deposit by mail (R5);
 *   let_go            the money did not come in time, so the time is free again;
 *   reminder          10 AM the day before, unless the booking was made or moved
 *                     inside the last day: its own mail is the reminder (cQ11);
 *   moved             a new time, with the calendar file moved in place;
 *   cancelled(_late)  the customer cancelled, in time or inside the window;
 *   cancelled_studio  the studio cancelled, with its reason and the refund (cQ28);
 *   offer             a time from the waiting list, on the offer's own link;
 *   review_request    10 AM the morning after a visit (cT7);
 *   review_reminder   once more, some days later, only while it is unanswered.
 *
 * And two texts, each its own kind, sent only through the studio's own
 * text provider, and only to a guest who agreed and has not said STOP:
 *
 *   reminder_text     beside the reminder, for a booking whose box was ticked;
 *                     a reminder the sending hours would push past the visit is
 *                     skipped, never sent late;
 *   offer_text        beside the offer. It carries no link (a text never does),
 *                     so it sends the guest to the offer's e-mail or the phone.
 *
 * And the legal duties', each to the address the person typed:
 *
 *   withdrawal_receipt  "Cancel a contract": what they sent, as they typed it, and
 *                       when it was received. Nothing was looked up;
 *   pack_bought         a pack paid for: its reference, the terms, the
 *                       cancellation policy and the withdrawal information;
 *   card_bought         a gift card paid for: the same, to the buyer. The card's
 *                       own mail to whoever it is for stays Offers'.
 *
 * And a member's, each heard from what Adminium writes on the member row or a
 * period (`memberships.ts`), to the member, in their language:
 *
 *   member_welcome      the membership is paid and running, once;
 *   member_renewal      the renewal ahead, at the days the studio set in
 *                       Adminium, and 30 days ahead at least for a yearly plan;
 *   member_pay_due      a pay-link member's next period is due: its pay link;
 *   member_failed       a renewal did not come in (past due);
 *   member_lapsed       none came in for long enough: the membership is on hold;
 *   member_trial_soon   a trial without a card ends in three days, and
 *   member_trial_today  on its last day, each with a sign-in link to the
 *                       member page, never a link that joins by itself;
 *   member_trial_moved  the studio ended trials without a card early;
 *   member_ending       cancelled: it ends at the end of what is paid for;
 *   member_ended        it has ended;
 *   member_price        the plan's price moves, 30 days ahead at least;
 *   member_plan_change  a change of plan is booked for the next renewal;
 *   member_upgraded     the difference of an upgrade at once is paid;
 *   member_pause        a pause is booked, or taken back (resumed).
 *
 * A paid period's receipt is Adminium's (the period payable's `receipt`), as a
 * booking's and a sale's are: one receipt per payment.
 *
 * The rest are not the app's to word: the sign-in code is the engine's (FIL-11),
 * gift cards are Offers' (L3-F13), connect links are the core's (L3-F14), and a
 * membership cancelled by the public cancel form gets Adminium's own receipt.
 *
 * The log is the dedupe: a kind already written for a booking is not written
 * again, except a move, which is told each time. A mail goes to the customer's
 * address, or a guest's own address on the booking, in the booking's language.
 * A reply reaches the studio's own address.
 */

import { receiptProducer } from "@adminiumjs/legal-kit/manifest";

export const BOOKING_KINDS = [
  "booked",
  "deposit_receipt",
  "deposit_link",
  "let_go",
  "reminder",
  "moved",
  "cancelled",
  "cancelled_late",
  "cancelled_studio",
  "offer",
  "review_request",
  "review_reminder",
  "withdrawal_receipt",
  "pack_bought",
  "card_bought",
] as const;
export type BookingKind = (typeof BOOKING_KINDS)[number];

/** A member's e-mails (`emails-members.ts` words them). */
export const MEMBER_KINDS = [
  "member_welcome",
  "member_renewal",
  "member_pay_due",
  "member_failed",
  "member_lapsed",
  "member_trial_soon",
  "member_trial_today",
  "member_trial_moved",
  "member_ending",
  "member_ended",
  "member_price",
  "member_plan_change",
  "member_upgraded",
  "member_pause",
] as const;
export type MemberKind = (typeof MEMBER_KINDS)[number];

export const KINDS = [...BOOKING_KINDS, ...MEMBER_KINDS] as const;
export type Kind = (typeof KINDS)[number];
export const isMemberKind = (kind: string): kind is MemberKind => (MEMBER_KINDS as readonly string[]).includes(kind);

/** The kinds sent as texts. One kind has one channel, so a text is a kind of its own. */
export const TEXT_KINDS = ["reminder_text", "offer_text"] as const;
export type TextKind = (typeof TEXT_KINDS)[number];
/** How the desk and the console name them. */
export const TEXT_NAMES: Record<TextKind, string> = { reminder_text: "Reminder text", offer_text: "Waiting-list offer text" };

/** A template's key: the app's own, in the one spelling keys take. */
export const templateKey = (kind: string) => `bookings-${kind.replace(/_/g, "-")}`;

const onBooking = (column: string, to: unknown, where?: Record<string, unknown>) => ({
  onChange: { table: "bookings", column, to, ...(where === undefined ? {} : { where }) },
});

/** A row that went through `paying` has this stamp, whatever it paid in the end. */
const WENT_THROUGH_PAYING = { column: "link_until", isNull: false };
const NEVER_PAYING = { column: "link_until", isNull: true };

/**
 * Both review mails hear the same move and leave the same way (cQ23: `arrived` counts, so a forgotten "Done" still asks),
 * only for a visit whose guest was told about them: made on a guest page, or ticked at the desk (`review_ask`).
 */
const reviewMail = (kind: Kind, date: string, days: number | { setting: { table: string; column: string } }) => ({
  kind,
  link: "booking_id",
  gate: { setting: { table: "settings", column: "reviews_on" } },
  ...onBooking("state", ["arrived", "done"], { column: "review_ask", eq: 1 }),
  due: { date, days, at: "10:00" },
  // One for each time the visit is marked arrived: an arrival taken back drops the waiting mail, and the real one asks again.
  repeatBy: "arrived_at",
  supersede: "review",
  dropWhen: [
    { column: "reviewed_at", isNull: false, reason: "no-longer-needed" },
    { column: "state", in: ["booked", "no_show", "cancelled"], reason: "no-longer-needed" },
  ],
});

/** A member row's move to a status, as Adminium writes it. */
const onMember = (to: string) => ({ onChange: { table: "memberships", column: "status", to } });
/** A change of one of the member row's columns, whatever it became. */
const memberChanged = (column: string, where: unknown) => ({ onChange: { table: "memberships", columns: [column], changed: true, where } });

/** A trial without a card, running: the only trial the studio holds, and the only one that ends unless the member joins. */
const NO_CARD_TRIAL = [
  { column: "status", eq: "trial" },
  { column: "way", eq: "trial" },
];
/** Before such a trial's end, by the hours a plan's row keeps for it (three days; the last morning). */
const beforeTrialEnds = (column: string, max: number, at?: string) => ({
  before: { table: "memberships", at: "trial_ends_at", lead: { via: "plan_id", table: "membership_plans", column, max, ...(at === undefined ? {} : { at }) }, where: NO_CARD_TRIAL },
});
/** The statuses a member may pay a period by link in: every one but a sign-up still open, which is on its pay page, and an end. */
const PAYS_BY_LINK = ["trial", "active", "past_due", "ending", "paused", "lapsed"];

/**
 * A member's e-mails, each on what Adminium writes on the member row or a period. Each status move is told once per
 * membership where it can only happen once (welcome, ended), and each time where it can come again (a renewal failing
 * twice, a cancel undone and made again).
 */
const MEMBER_PRODUCERS = [
  // Once, when the contract starts: a trial with a card is one from its first day (the welcome carries its terms and
  // withdrawal lines). A trial without a card is no contract yet; it is welcomed when the person joins.
  { kind: "member_welcome", link: "membership_id", onChange: { table: "memberships", column: "status", to: ["trial", "active"], where: { column: "way", in: ["provider", "link"] } } },
  // At the days before a renewal the studio set in Adminium; a yearly plan's 30 days ahead at least.
  { kind: "member_renewal", link: "membership_id", before: { table: "memberships", at: "renews_at", lead: { memberships: "renewal", max: 24 * 60, at: "09:00" }, where: { column: "status", eq: "active" } } },
  // A pay-link member's next period, written due ahead of the renewal: its pay link. One paid at once (a resume at the desk) is not told.
  {
    kind: "member_pay_due",
    link: "period_id",
    onCreate: {
      table: "membership_periods",
      where: [
        { column: "state", eq: "due" },
        { column: "kind", eq: "period" },
        { column: "way", eq: "link" },
        { column: "member_status", in: PAYS_BY_LINK },
      ],
    },
    holdSeconds: 5,
    dropWhen: [{ column: "state", in: ["paid", "void", "refunded"], reason: "no-longer-needed" }],
  },
  // A charge the payment service could not take. A pay-link member's period has its own mail with its link, and a
  // resume paid by link sets past due too: neither is a failed payment.
  { kind: "member_failed", link: "membership_id", onChange: { table: "memberships", column: "status", to: "past_due", where: { column: "way", eq: "provider" } }, repeat: true },
  { kind: "member_lapsed", link: "membership_id", ...onMember("lapsed"), repeat: true },
  { kind: "member_trial_soon", link: "membership_id", ...beforeTrialEnds("trial_notice_hours", 72) },
  { kind: "member_trial_today", link: "membership_id", ...beforeTrialEnds("trial_day_hours", 24, "09:00") },
  // The studio ended trials without a card early: the new end, and the one it replaces.
  { kind: "member_trial_moved", link: "membership_id", ...memberChanged("trial_ends_at", NO_CARD_TRIAL), repeat: true, was: ["trial_ends_at"] },
  { kind: "member_ending", link: "membership_id", ...onMember("ending"), repeat: true },
  // Only a membership that began: Adminium also ends a sign-up left unfinished, which never was one.
  { kind: "member_ended", link: "membership_id", onChange: { table: "memberships", column: "status", to: "ended", where: { column: "began", eq: 1 } } },
  { kind: "member_price", link: "membership_id", ...memberChanged("price_moves_at", { column: "price_moves_at", isNull: false }), repeat: true },
  // An upgrade at once sets the next plan only until its difference is paid: a moment's wait lets it pass untold.
  {
    kind: "member_plan_change",
    link: "membership_id",
    ...memberChanged("next_plan_id", { column: "next_plan_id", isNull: false }),
    repeat: true,
    holdSeconds: 60,
    dropWhen: [{ column: "next_plan_id", isNull: true, reason: "no-longer-needed" }],
  },
  { kind: "member_upgraded", link: "period_id", onChange: { table: "membership_periods", column: "state", to: "paid", where: { column: "kind", eq: "difference" } } },
  // Booked (the day it begins) or taken back (resumed): one kind, since the producers an outbox may have run out. A
  // resume's charge settles a moment after the pause is lifted.
  // A cancel while paused lifts the pause before it ends the membership: that is no resume.
  {
    kind: "member_pause",
    link: "membership_id",
    ...memberChanged("pauses_at", { column: "status", in: ["active", "paused", "past_due"] }),
    repeat: true,
    holdSeconds: 30,
    dropWhen: [{ column: "status", in: ["ending", "ended"], reason: "no-longer-needed" }],
  },
];

export const OUTBOX = {
  table: "messages",
  columns: {
    kind: "kind",
    status: "status",
    to: "to_address",
    language: "language",
    due: "due_at",
    sentAt: "sent_at",
    error: "error",
    skipReason: "skip_reason",
    was: "was",
    repeatKey: "repeat_key",
    // One code beside each text's sentence (`sent`, `no-consent`, `not-set-up`, …): what the desk reads.
    textReason: "text_reason",
  },
  links: { booking: "booking_id", customer: "customer_id", purchase: "purchase_id", withdrawal: "withdrawal_id", membership: "membership_id", period: "period_id" },
  recipient: {
    via: "customer_id",
    table: "customers",
    email: "email",
    name: "name",
    // The booking's own language, whatever the person's row says; a member's, as their customer row had it when they joined.
    language: { column: "language" },
    // The person's number, for a text whose booking holds none (a desk's offer from the waiting list).
    phone: "phone",
    // A text goes first to the number typed on its booking: the box's yes was given for that number, and a
    // returning guest's typed number never changes their customer row (ACC-6).
    textPhone: { via: "booking_id", column: "phone" },
    // A guest has no customer row yet: the booking carries their details.
    fallback: { via: "booking_id", email: "email", name: "name", language: "language", phone: "phone" },
  },
  // The studio's phone, else its e-mail: what a text that cannot take a STOP reply gives for stopping.
  settings: { table: "settings", name: "studio_name", replyTo: "email", phone: "phone" },
  pages: { manage: "/b", booking: "/book" },
  kinds: Object.fromEntries([...KINDS, ...TEXT_KINDS].map((kind) => [kind, templateKey(kind)])),
  channels: Object.fromEntries(TEXT_KINDS.map((kind) => [kind, "sms"])),
  classes: Object.fromEntries([...KINDS, ...TEXT_KINDS].map((kind) => [kind, "service"])),
  // The guest asked to be told when a time opens, and the offer may close within hours (it ends before the visit's notice):
  // it goes when the desk makes it, not the next morning. A reminder keeps the sending hours.
  waiting: ["offer_text"],
  // The two review mails are the only ones a person can refuse (cQ10): the box, the stop link and Your visits' switch.
  purposes: { review_request: "surveys", review_reminder: "surveys" },
  reviewLinks: { kinds: ["review_request", "review_reminder"], link: "booking", page: "/review" },
  producers: [
    // Nothing paid online: at the studio, or an offer taken with nothing to pay.
    { kind: "booked", link: "booking_id", onCreate: { table: "bookings", where: { column: "state", eq: "booked" } } },
    { kind: "booked", link: "booking_id", ...onBooking("state", "booked", NEVER_PAYING) },
    // The money landed, or a code or a card covered it.
    { kind: "deposit_receipt", link: "booking_id", ...onBooking("state", "booked", WENT_THROUGH_PAYING) },
    { kind: "deposit_link", link: "booking_id", onCreate: { table: "bookings", where: { column: "deposit_link", eq: true } } },
    // Only a time that was waiting for money. Letting it go yourself needs no mail about it.
    {
      kind: "let_go",
      link: "booking_id",
      ...onBooking("state", "lapsed", WENT_THROUGH_PAYING),
      holdSeconds: 5,
      dropWhen: [{ column: "lapsed_by", eq: "guest", reason: "no-longer-needed" }],
    },
    {
      kind: "reminder",
      link: "booking_id",
      before: {
        table: "bookings",
        at: "starts_at",
        lead: { via: "service_id", table: "services", column: "remind_hours", max: 48, at: "10:00" },
        where: { column: "reminds", eq: 1 },
      },
    },
    // The text beside it: the same moment, only where the guest ticked the box on this booking.
    {
      kind: "reminder_text",
      link: "booking_id",
      before: {
        table: "bookings",
        at: "starts_at",
        lead: { via: "service_id", table: "services", column: "remind_hours", max: 48, at: "10:00" },
        where: { column: "text_reminds", eq: 1 },
      },
    },
    {
      kind: "moved",
      link: "booking_id",
      // A new time or a new person: the guest was told who, and when.
      onChange: { table: "bookings", columns: ["starts_at", "team_id"], changed: true, where: { column: "state", eq: "booked" } },
      repeat: true,
      was: ["starts_at"],
    },
    // A cancel by the customer. The late flag is set in the same write, so the on-time words wait a moment and give way to it.
    {
      kind: "cancelled",
      link: "booking_id",
      ...onBooking("state", "cancelled", { column: "cancelled_by", eq: "customer" }),
      was: ["shown_paid"],
      holdSeconds: 30,
      dropWhen: [{ column: "late_cancel", eq: true, reason: "no-longer-needed" }],
    },
    { kind: "cancelled_late", link: "booking_id", ...onBooking("late_cancel", true, { column: "cancelled_by", eq: "customer" }), was: ["shown_paid"] },
    { kind: "cancelled_studio", link: "booking_id", ...onBooking("state", "cancelled", { column: "cancelled_by", eq: "studio" }), was: ["shown_paid"] },
    { kind: "offer", link: "booking_id", onCreate: { table: "bookings", where: { column: "state", eq: "offered" } } },
    // Held a moment and asked again at the last one: an offer taken, turned down or run out by then is not texted (a text
    // that waits for the day's limit included).
    {
      kind: "offer_text",
      link: "booking_id",
      onCreate: { table: "bookings", where: { column: "state", eq: "offered" } },
      holdSeconds: 5,
      dropWhen: [{ column: "state", in: ["paying", "booked", "lapsed", "cancelled"], reason: "no-longer-needed" }],
    },
    // The receipt of "Cancel a contract", at once, to the address typed, in the language it was sent in (legal-kit's
    // producer): at most 50 a day for the studio; one past it is kept, held, until staff let it go, and the customer is
    // answered the same. The same mail whether a booking or a purchase of that number exists or not.
    { ...receiptProducer({ kind: "withdrawal_receipt" }) },
    // A sale paid: its confirmation, to the buyer, with the legal texts. A pack's and a gift card's words differ.
    { kind: "pack_bought", link: "purchase_id", onChange: { table: "purchases", column: "state", to: "paid", where: { column: "pack_paid", eq: 1 } }, recipient: { column: "buyer_email", name: "buyer_name", language: "language" } },
    { kind: "card_bought", link: "purchase_id", onChange: { table: "purchases", column: "state", to: "paid", where: { column: "pack_paid", eq: 0 } }, recipient: { column: "buyer_email", name: "buyer_name", language: "language" } },
    reviewMail("review_request", "starts_at", 1),
    // Counted from the morning of the request, so "4 days" in Settings is 4 days after it.
    reviewMail("review_reminder", "review_from", { setting: { table: "settings", column: "review_reminder_days" } }),
    ...MEMBER_PRODUCERS,
  ],
};
