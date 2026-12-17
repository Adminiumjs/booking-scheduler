/**
 * The studio's e-mails, one template per outbox kind, in the eight languages.
 *
 * A language is only its words (`Words`): the layout is written once below, so
 * no language can lose a block the others have. Short marks stand for the
 * outbox's variables and are expanded here, so a translator never retypes one:
 *
 *   {S} service · {D} day · {T} time · {P} the person · {N} the reader's first name
 *   {PAID} paid · {REST} left to pay at the studio · {DUE} to pay online now
 *   {WAS} what had been paid before a cancel · {FREE} free to change until
 *   {HOLD} the hold's minutes · {UNTIL} the deposit link's last moment · {H} the cancel window's hours
 *
 * Mail has one light palette and no icons (L3-F4, F5): the engine draws the
 * tables, the button and the plain-text part. A money line is left out when
 * there is nothing to say, and every sentence that depends on the row is chosen
 * by a variable, never by what the writer assumed (L3-F7, F9).
 */
import { EMAIL_EN, type Words } from "./email-en.ts";
import { MEMBER_EN, type MemberWords } from "./email-members.ts";
import { MEMBER_AR, MEMBER_CS, MEMBER_DA, MEMBER_DE, MEMBER_FR, MEMBER_ZH_CN, MEMBER_ZH_TW } from "./email-members-words.ts";
import { EMAIL_AR, EMAIL_CS, EMAIL_DA, EMAIL_DE, EMAIL_FR, EMAIL_ZH_CN, EMAIL_ZH_TW } from "./email-words.ts";
import { emailForm, emailLocked, LEGAL_EMAIL_WORDS } from "./emails-legal.ts";
import { LOCALES, type Tag } from "./labels.ts";
import { isMemberKind, KINDS, templateKey, type BookingKind, type Kind, type MemberKind } from "./outbox.ts";

export { EMAIL_EN, MEMBER_EN, type MemberWords, type Words };
export const STAFF_TEMPLATE = "bookings-staff-booked";

const MARKS: Record<string, string> = {
  "{S}": "{{service.name}}",
  "{D}": "{{booking.starts_at.date}}",
  "{T}": "{{booking.starts_at.time}}",
  "{P}": "{{team.name}}",
  "{N}": "{{recipient.first_name}}",
  "{PAID}": "{{booking.shown_paid.money}}",
  "{REST}": "{{booking.rest_at_studio.money}}",
  "{DUE}": "{{booking.pay_due.money}}",
  "{WAS}": "{{was.shown_paid.money}}",
  "{FREE}": "{{booking.free_until.date}}, {{booking.free_until.time}}",
  "{HOLD}": "{{practice.hold_min}}",
  "{UNTIL}": "{{booking.link_until.date}}, {{booking.link_until.time}}",
  "{H}": "{{practice.cancel_hours}}",
  "{AT}": "{{booking.early_start_at.date}}, {{booking.early_start_at.time}}",
  // A member's: the membership, its plan, the period a mail is about (`email-members.ts`).
  "{PLAN}": "{{plan.name}}",
  "{PRICE}": "{{plan.price.money}}",
  "{EVERY}": "{{plan.period.label}}",
  "{FEE}": "{{plan.joining_fee.money}}",
  "{RENEWS}": "{{membership.renews_at.date}}",
  "{THROUGH}": "{{membership.paid_through}}",
  "{CREDITS}": "{{membership.credits}}",
  "{TRIAL}": "{{membership.trial_ends_at.date}}",
  "{TRIALT}": "{{membership.trial_ends_at.time}}",
  "{TRIALDAY}": "{{membership.trial_ends_at.relative_day}}",
  "{WASTRIAL}": "{{was.trial_ends_at.date}}",
  "{PAUSE}": "{{membership.pauses_at.date}}",
  "{MOVES}": "{{membership.price_moves_at.date}}",
  "{NEXT}": "{{membership.next_plan.name}}",
  "{NEXTPRICE}": "{{membership.next_plan.price.money}}",
  "{AMOUNT}": "{{period.amount.money}}",
  "{PFROM}": "{{period.starts_on}}",
  "{PTO}": "{{period.ends_on}}",
  "{NEWPLAN}": "{{period.plan_name}}",
  "{NEWPRICE}": "{{period.plan.price.money}}",
  "{EXTRA}": "{{period.pack_uses}}",
  "{STUDIO}": "{{appName}}",
};
const fill = (text: string) => text.replace(/\{[A-Z]+\}/g, (mark) => MARKS[mark] ?? mark);

type Block = { block: string; id: string; data: Record<string, unknown>; showWhen?: { var: string }; otherwise?: string };

const para = (id: string, ...paras: string[]): Block => ({ block: "email.text", id, data: { paras: paras.map(fill) } });
const when = (variable: string, block: Block, otherwise?: string): Block => ({ ...block, showWhen: { var: variable }, ...(otherwise === undefined ? {} : { otherwise: fill(otherwise) }) });
const heading = (text: string): Block => ({ block: "email.heading", id: "heading", data: { text: fill(text) } });
const subheading = (id: string, text: string): Block => ({ block: "email.heading", id, data: { text: fill(text), level: 2 } });
const button = (id: string, label: string, url: string): Block => ({ block: "email.button", id, data: { label: fill(label), url } });
const links = (id: string, ...items: { label: string; url: string }[]): Block => ({ block: "email.social", id, data: { links: items.map((item) => ({ label: fill(item.label), url: item.url })) } });
const lines = (id: string, ...rows: { label: string; amount: string }[]): Block => ({ block: "email.tax-breakdown", id, data: { lines: rows.map((row) => ({ label: fill(row.label), amount: fill(row.amount) })) } });

/** The booking's own link: the token rides the fragment, so it reaches no log (cT8). */
const OWN_LINK = "{{manage_url}}#{{booking.link_token}}";

const facts = (w: Words) =>
  lines(
    "booking",
    { label: "{S}", amount: `{{booking.minutes}} ${w.minutes}` },
    { label: w.when, amount: "{D} · {{booking.time_range}}" },
    { label: w.with, amount: "{P}" },
    { label: w.code, amount: "{{booking.code}}" },
  );
/** The same, for a time nobody has paid for yet: while "Anyone" chose the person, the mail does not say who (§7). */
const factsUnsaid = (w: Words): Block[] => [
  lines("booking", { label: "{S}", amount: `{{booking.minutes}} ${w.minutes}` }, { label: w.when, amount: "{D} · {{booking.time_range}}" }),
  when("booking.named_person", lines("with", { label: w.with, amount: "{P}" })),
  lines("code", { label: w.code, amount: "{{booking.code}}" }),
];
const priceAtStudio = (w: Words) => lines("price", { label: `${w.price} · ${w.atStudio}`, amount: "{{booking.net_price.money}}" });
/** What is owed on a visit already booked: what it costs, what came in online, what is left to pay at the studio. */
const owed = (w: Words): Block[] => [
  lines("price", { label: w.price, amount: "{{booking.net_price.money}}" }),
  when("booking.shown_paid", lines("paid", { label: w.paidOnline, amount: "{PAID}" })),
  when("booking.rest_at_studio", lines("rest", { label: w.toPayStudio, amount: "{REST}" })),
];
/** "Add to calendar" and its two links, left out of a mail whose visit no longer holds a time. */
const addToCalendar = (w: Words): Block[] => [
  when("calendarGoogle", para("calendar-title", w.addToCalendar)),
  when("calendarGoogle", links("calendar", { label: "Google Calendar", url: "{{calendarGoogle}}" }, { label: "Outlook", url: "{{calendarOutlook}}" })),
];
const manage = (w: Words) => links("manage", { label: w.manage, url: OWN_LINK });
const bookAnother = (w: Words) => button("again", w.bookAnother, "{{booking_url}}");

/** The policy line follows the deadline: never a "free until" that has already passed (L3-F7). */
const policy = (w: Words): Block => when("booking.free_hours", para("policy", w.freeUntil), w.tooLate);
/** Said only when money came in online, so a visit paid at the studio or covered by a code is promised nothing. */
const paidPolicy = (w: Words): Block => when("booking.shown_paid", para("paid-policy", w.paidPolicy));

/** A block sent only while a variable is filled (`onlyWith`), or only while it is empty (`onlyWithout`). */
const onlyWith = (variable: string, block: Block): Block => ({ ...block, data: { ...block.data, onlyWith: variable } });
const onlyWithout = (variable: string, block: Block): Block => ({ ...block, data: { ...block.data, onlyWithout: variable } });

/**
 * What a contract's confirmation carries below it, as its row was made: the legal texts of the version the booking or
 * the sale was made under (Adminium 0.3.86, `{{booking.legal.*}}` / `{{purchase.legal.*}}`), never a text published
 * since, and which version that is and when the customer accepted it. Its terms (where the version holds none: the
 * studio's from its settings, else the app's own short terms); the withdrawal information with the EU's model form, or
 * for a leisure booking on a set date the "no right of withdrawal" line, never both; and the record of an early start
 * asked for. A sale (a pack, a gift card) always carries the right. Product research, not legal advice.
 */
function legalParts(tag: Tag, about: "booking" | "sale"): Block[] {
  const lw = LEGAL_EMAIL_WORDS[tag];
  const lk = emailLocked(tag);
  const form = emailForm(tag);
  const row = about === "sale" ? "purchase" : "booking";
  const version = `${row}.legal`;
  // A sale always carries the right; a booking unless it is leisure on a set date.
  const right = (block: Block) => (about === "sale" ? block : when("booking.withdrawal_right", block));
  const accepted = lw.acceptedLine.replace("{AT}", `{{${row}.terms_accepted_at.date}}, {{${row}.terms_accepted_at.time}}`);
  return [
    para("keep-it", lw.keepIt),
    subheading("terms-title", lw.termsTitle),
    when(`${version}.terms`, para("terms", `{{${version}.terms}}`)),
    onlyWithout(`${version}.terms`, when("practice.terms", para("terms-own", "{{practice.terms}}"), about === "sale" ? lw.appSaleTerms : lw.appTerms)),
    when(`${version}.version`, para("terms-version", lw.versionLine.replace("{N}", `{{${version}.version}}`))),
    when(`${row}.terms_accepted_at`, para("terms-accepted", accepted)),
    ...(about === "booking" ? [when("booking.no_withdrawal", para("no-withdrawal", lk.noWithdrawal))] : []),
    right(subheading("withdraw-title", lw.withdrawTitle)),
    about === "sale" ? when(`${version}.withdrawal_info`, para("withdraw", `{{${version}.withdrawal_info}}`)) : onlyWith("booking.withdrawal_right", when(`${version}.withdrawal_info`, para("withdraw", `{{${version}.withdrawal_info}}`))),
    onlyWithout(`${version}.withdrawal_info`, right(para("withdraw-own", `{{practice.withdrawal_info|${lw.notWritten}}}`))),
    right(subheading("form-title", form.title)),
    right(para("form", form.intro, form.to, ...form.lines, form.note)),
    ...(about === "booking"
      ? [when("booking.early_start_at", subheading("early-title", lw.earlyTitle)), when("booking.early_start_at", para("early", lw.earlyAsked, `“${lk.earlyStart}”`))]
      : []),
  ];
}

/** A detail card: its title, then its label and value rows. */
const card = (id: string, title: string, ...rows: { label: string; amount: string }[]): Block => {
  const made = lines(id, ...rows);
  return { ...made, data: { kicker: fill(title), ...made.data } };
};

/**
 * A member's mails' links: a sign-in link that opens the member's own page (`/membership`, the route the outbox's
 * `membership` link names), minted for the member's own address only, and never one that joins or pays by itself.
 */
const SIGN_IN = "{{signInLink}}";

/**
 * What a membership's welcome carries below it, as a sale's confirmation does: the terms, which version and when they
 * were accepted, the withdrawal information with the EU's model form, and the record of an early start asked for. The
 * texts are the install's as published now (`{{legal.*}}`): a membership's row holds the version it was joined under,
 * and Adminium fills a row's own texts only for an order's version column. Product research, not legal advice.
 */
function memberLegalParts(tag: Tag, m: MemberWords): Block[] {
  const lw = LEGAL_EMAIL_WORDS[tag];
  const form = emailForm(tag);
  const moment = "{{membership.terms_accepted_at.date}}, {{membership.terms_accepted_at.time}}";
  return [
    para("keep-it", m.keepIt),
    subheading("terms-title", lw.termsTitle),
    when("legal.terms", para("terms", "{{legal.terms}}")),
    onlyWithout("legal.terms", when("practice.terms", para("terms-own", "{{practice.terms}}"), m.appTerms)),
    when("membership.legal_versioned", para("terms-version", lw.versionLine.replace("{N}", "{{membership.legal_version}}"))),
    when("membership.terms_accepted_at", para("terms-accepted", lw.acceptedLine.replace("{AT}", moment))),
    subheading("withdraw-title", lw.withdrawTitle),
    when("legal.withdrawal_info", para("withdraw", "{{legal.withdrawal_info}}")),
    onlyWithout("legal.withdrawal_info", para("withdraw-own", `{{practice.withdrawal_info|${lw.notWritten}}}`)),
    subheading("form-title", form.title),
    para("form", form.intro, form.to, ...form.lines, form.note),
    when("membership.early_asked", subheading("early-title", lw.earlyTitle)),
    when("membership.early_asked", para("early", lw.earlyAsked.replace("{AT}", moment), `“${emailLocked(tag).earlyStart}”`)),
  ];
}

/**
 * A member's mail: one heading, a detail card, one main button, and the link to the member's page last (the footer's
 * "Manage your membership"). A trial's button says under it that the link signs in and nothing joins by itself.
 */
function memberBlocks(kind: MemberKind, m: MemberWords, tag: Tag): { subject: string; preheader: string; blocks: Block[] } {
  // A link is minted only for the member's own address as stored: without one, the blocks that lead through it leave
  // (a button with no link leaves by itself).
  const signedIn = (block: Block) => when("signInLink", block);
  const manage = signedIn(links("manage", { label: m.manage, url: SIGN_IN }));
  const manageButton = button("manage-button", m.manage, SIGN_IN);
  const keep = [button("keep", m.keep, SIGN_IN), signedIn(para("sign-in-first", m.signInFirst))];
  const fee = when("plan.joining_fee", para("fee", m.trialFee));
  const through = when("membership.paid_through", lines("paid-through", { label: m.paidThrough, amount: "{THROUGH}" }));
  switch (kind) {
    case "member_welcome":
      return {
        subject: m.welcomeSubject,
        preheader: m.welcomePre,
        blocks: [
          heading(m.welcomeHeading),
          // What the plan gives, in the studio's words, where it wrote any: a card's row cannot be left out alone.
          when("plan.description", para("gives", "{{plan.description}}")),
          card(
            "plan",
            "{PLAN}",
            { label: m.price, amount: "{PRICE} · {EVERY}" },
            { label: m.firstRenewal, amount: "{{membership.renews_at.date|–}}" },
            // A plan with no credits is unlimited.
            { label: m.classesNow, amount: m.creditsUntil.replace("{CREDITS}", `{{membership.credits|${m.unlimited}}}`).replace("{THROUGH}", "{{membership.paid_through|–}}") },
          ),
          // What was paid to join: the period, and the joining fee where it is a payment of its own. A trial with a
          // card has paid nothing yet.
          when("membership.paid_through", subheading("paid-title", m.paid)),
          {
            showWhen: { var: "membership.paid_through" },
            block: "email.rows",
            id: "paid",
            data: {
              from: { link: "membership", table: "membership_periods", via: "membership_id", orderBy: "starts_on", where: { column: "state", in: ["paid"] }, limit: 4 },
              row: { title: "{{row.kind.label}}", meta: "{{row.starts_on}} – {{row.ends_on}}", amount: "{{row.amount.money}}" },
            },
          },
          button("book", m.book, "{{booking_url}}"),
          when("membership.early_asked", para("withdraw-note", m.welcomeEarly), m.welcomeNoEarly),
          para("cancel-note", m.welcomeCancel),
          ...memberLegalParts(tag, m),
          manage,
        ],
      };
    case "member_renewal":
      return {
        subject: m.renewalSubject,
        preheader: m.renewalPre,
        blocks: [
          heading(m.renewalHeading),
          card("renewal", "{PLAN}", { label: m.renews, amount: "{RENEWS}" }, { label: m.way, amount: "{{membership.way.label}}" }),
          when("membership.price_moves_at", lines("new-price", { label: m.newPriceFrom, amount: "{PRICE} · {EVERY}" })),
          manageButton,
          para("stop", m.renewalStop),
          manage,
        ],
      };
    case "member_pay_due":
      return {
        subject: m.payDueSubject,
        preheader: m.payDuePre,
        blocks: [heading(m.payDueHeading), para("body", m.payDueBody), button("pay", m.payNow, "{{pay_url}}"), para("note", m.payDueNote), manage],
      };
    case "member_failed":
      return {
        subject: m.failedSubject,
        preheader: m.failedPre,
        blocks: [heading(m.failedHeading), para("body", m.failedBody), through, button("fix", m.fixPayment, SIGN_IN), manage],
      };
    case "member_lapsed":
      return {
        subject: m.lapsedSubject,
        preheader: m.lapsedPre,
        blocks: [heading(m.lapsedHeading), para("body", m.lapsedBody), button("pay", m.payBack, SIGN_IN), manage],
      };
    case "member_trial_soon":
      return { subject: m.trialSoonSubject, preheader: m.trialSoonPre, blocks: [heading(m.trialSoonHeading), para("body", m.trialSoonBody), fee, ...keep, manage] };
    case "member_trial_today":
      return { subject: m.trialTodaySubject, preheader: m.trialTodayPre, blocks: [heading(m.trialTodayHeading), para("body", m.trialTodayBody), fee, ...keep, manage] };
    case "member_trial_moved":
      return { subject: m.trialMovedSubject, preheader: m.trialMovedPre, blocks: [heading(m.trialMovedHeading), para("body", m.trialMovedBody), ...keep, manage] };
    case "member_ending":
      return { subject: m.endingSubject, preheader: m.endingPre, blocks: [heading(m.endingHeading), para("body", m.endingBody), through, button("keep", m.keep, SIGN_IN), manage] };
    case "member_ended":
      return {
        subject: m.endedSubject,
        preheader: m.endedPre,
        blocks: [heading(m.endedHeading), when("membership.paid_through", para("body", m.endedBody), m.endedTrial), button("again", m.joinAgain, SIGN_IN), manage],
      };
    case "member_price":
      return {
        subject: m.priceSubject,
        preheader: m.pricePre,
        blocks: [
          heading(m.priceHeading),
          // A change to a dearer plan is a new price too: then the plan it moves to says what it costs.
          when("membership.next_plan.name", para("body", m.priceNextBody), m.priceBody),
          para("keep", m.priceKeep),
          para("paypal", m.paypal),
          manageButton,
          // The way out, beside the news: a new price may be refused by leaving.
          signedIn(links("cancel", { label: m.cancelMine, url: SIGN_IN })),
          manage,
        ],
      };
    case "member_plan_change":
      return {
        subject: m.changeSubject,
        preheader: m.changePre,
        blocks: [
          when("membership.renews_at", heading(m.changeHeading), m.changeLater),
          card("change", m.changeTitle, { label: m.changeFrom, amount: "{PLAN} · {PRICE}" }, { label: m.changeTo, amount: "{NEXT} · {NEXTPRICE}" }),
          when("membership.renews_at", lines("starts", { label: m.changeStarts, amount: "{RENEWS}" })),
          para("paypal", m.paypal),
          manageButton,
          manage,
        ],
      };
    case "member_upgraded":
      return {
        subject: m.upgradedSubject,
        preheader: m.upgradedPre,
        blocks: [
          when("period.plan_name", heading(m.upgradedHeading), m.upgradedSubject),
          card("upgrade", m.upgradedTitle, { label: m.paidToday, amount: "{AMOUNT}" }),
          when("period.pack_uses", lines("classes", { label: m.extraClasses, amount: m.extraUntil })),
          when("membership.renews_at", lines("from", { label: m.fromRenewal, amount: "{NEWPRICE} · {EVERY}" })),
          button("book", m.book, "{{booking_url}}"),
          manage,
        ],
      };
    case "member_pause":
      return {
        subject: m.pauseSubject,
        preheader: m.pausePre,
        blocks: [
          // Booked: the day it begins. Taken back (resumed): welcome back, and when it renews.
          when("membership.pauses_at", heading(m.pausedHeading), m.resumedHeading),
          when("membership.pauses_at", para("body", m.pausedBody), m.resumedBody),
          onlyWithout("membership.pauses_at", when("membership.renews_at", lines("renews", { label: m.renews, amount: "{RENEWS}" }))),
          onlyWith("membership.pauses_at", manageButton),
          onlyWithout("membership.pauses_at", button("book", m.book, "{{booking_url}}")),
          manage,
        ],
      };
  }
}

/** The cancellation policy's locked line: the legal right stays, said under the policy of a booking that has it. */
const rightStays = (tag: Tag): Block => when("booking.withdrawal_right", para("right-stays", emailLocked(tag).rightStays));

/**
 * The blocks every copy of a confirmation keeps, whoever edited it (Adminium 0.3.86 `mustCarry`): Adminium adds the
 * app's own back at the end of a sent copy that dropped one or changed what it reads. A booking's: the policy's locked
 * line, the terms and their version, the "no right of withdrawal" line or the withdrawal information and the form, and
 * the early-start record. A sale's: its cancellation policy, the terms and their version, the withdrawal information
 * and the form.
 */
export const MUST_CARRY: Partial<Record<Kind, string[]>> = {
  booked: ["right-stays", "terms", "terms-own", "terms-version", "terms-accepted", "no-withdrawal", "withdraw", "withdraw-own", "form", "early"],
  deposit_receipt: ["right-stays", "terms", "terms-own", "terms-version", "terms-accepted", "no-withdrawal", "withdraw", "withdraw-own", "form", "early"],
  pack_bought: ["policy", "terms", "terms-own", "terms-version", "terms-accepted", "withdraw", "withdraw-own", "form"],
  card_bought: ["policy", "terms", "terms-own", "terms-version", "terms-accepted", "withdraw", "withdraw-own", "form"],
  member_welcome: ["terms", "terms-own", "terms-version", "terms-accepted", "withdraw", "withdraw-own", "form", "early"],
};

function blocks(kind: BookingKind, w: Words, tag: Tag): { subject: string; preheader: string; blocks: Block[] } {
  const anyoneLine = when("booking.shown_anyone", para("anyone", w.anyone));
  const lw = LEGAL_EMAIL_WORDS[tag];
  switch (kind) {
    case "withdrawal_receipt":
      return {
        subject: lw.receiptSubject,
        preheader: lw.receiptPre,
        blocks: [
          heading(lw.receiptHeading),
          para("intro", lw.receiptIntro),
          lines(
            "declared",
            { label: lw.reference, amount: "{{withdrawal.number}}" },
            { label: lw.name, amount: "{{withdrawal.name}}" },
            { label: lw.orderNumber, amount: "{{withdrawal.order_ref}}" },
            { label: lw.cancelling, amount: "{{withdrawal.scope.label}}" },
            { label: lw.received, amount: "{{withdrawal.received_at}}" },
          ),
          when("withdrawal.which", lines("which", { label: lw.whichPart, amount: "{{withdrawal.which}}" })),
          para("after", lw.receiptAfter),
          para("why", lw.whyReceipt),
        ],
      };
    case "pack_bought":
      return {
        subject: lw.packSubject,
        preheader: lw.packPre,
        blocks: [
          heading(lw.packHeading),
          para("intro", lw.packIntro),
          lines(
            "purchase",
            { label: lw.reference, amount: "{{purchase.code}}" },
            { label: lw.pack, amount: "{{purchase.pack_name}}" },
            { label: lw.visits, amount: "{{purchase.pack_uses}}" },
            { label: lw.paid, amount: "{{purchase.total.money}}" },
          ),
          subheading("policy-title", lw.policyTitle),
          para("policy", lw.packPolicy),
          ...legalParts(tag, "sale"),
        ],
      };
    case "card_bought":
      return {
        subject: lw.cardSubject,
        preheader: lw.cardPre,
        blocks: [
          heading(lw.cardHeading),
          para("intro", lw.cardIntro),
          lines("purchase", { label: lw.reference, amount: "{{purchase.code}}" }, { label: lw.amount, amount: "{{purchase.total.money}}" }),
          subheading("policy-title", lw.policyTitle),
          para("policy", lw.cardPolicy),
          ...legalParts(tag, "sale"),
        ],
      };
    case "booked":
      return {
        subject: w.bookedSubject,
        preheader: `${w.bookedPre} ${w.atStudio}.`,
        blocks: [heading(w.bookedHeading), para("thanks", w.bookedThanks), facts(w), anyoneLine, priceAtStudio(w), ...addToCalendar(w), para("file", w.fileAttached), policy(w), rightStays(tag), manage(w), ...legalParts(tag, "booking")],
      };
    case "deposit_receipt":
      return {
        subject: w.bookedSubject,
        preheader: w.paidPre,
        blocks: [
          heading(w.bookedHeading),
          when("booking.shown_paid", para("thanks", w.paidThanks), w.heldThanks),
          facts(w),
          anyoneLine,
          ...owed(w),
          ...addToCalendar(w),
          para("file", w.fileAttached),
          policy(w),
          paidPolicy(w),
          rightStays(tag),
          manage(w),
          ...legalParts(tag, "booking"),
        ],
      };
    case "deposit_link":
      return {
        subject: w.linkSubject,
        preheader: w.linkPre,
        blocks: [
          heading(w.linkHeading),
          para("intro", w.linkIntro),
          ...factsUnsaid(w),
          lines("price", { label: w.price, amount: "{{booking.net_price.money}}" }, { label: w.toPayOnline, amount: "{DUE}" }),
          when("booking.rest_at_studio", lines("rest", { label: w.toPayStudio, amount: "{REST}" })),
          para("hold", w.linkHold, w.linkUntil),
          button("pay", w.linkPay, OWN_LINK),
          para("secure", w.linkSecure, w.linkNoCard),
          policy(w),
          para("paid-policy", w.paidPolicy),
        ],
      };
    case "let_go":
      return {
        subject: w.letSubject,
        preheader: w.letPre,
        blocks: [heading(w.letHeading), para("body", w.letBody), ...factsUnsaid(w), bookAnother(w)],
      };
    case "reminder":
      return {
        subject: w.remSubject,
        preheader: w.remPre,
        blocks: [
          heading(w.remHeading),
          para("intro", w.remIntro),
          facts(w),
          ...owed(w),
          when("service.bring", para("bring", w.remBring)),
          when("booking.free_at_reminder", para("policy", w.remFree), w.remLate),
          paidPolicy(w),
          manage(w),
        ],
      };
    case "moved":
      return {
        subject: w.movedSubject,
        preheader: w.movedPre,
        blocks: [heading(w.movedHeading), para("intro", w.movedIntro), facts(w), ...owed(w), ...addToCalendar(w), para("file", w.movedFile, w.movedOld), policy(w), paidPolicy(w), manage(w)],
      };
    case "cancelled":
      return {
        subject: w.cancelSubject,
        preheader: w.cancelPre,
        blocks: [
          heading(w.cancelHeading),
          para("intro", w.cancelIntro),
          when("was.shown_paid", para("back", w.cancelBack, w.cancelBackNote)),
          facts(w),
          para("file", w.fileRemoves),
          bookAnother(w),
        ],
      };
    case "cancelled_late":
      return {
        subject: w.cancelSubject,
        preheader: w.latePre,
        blocks: [
          heading(w.cancelHeading),
          para("intro", w.lateIntro),
          when("was.shown_paid", para("kept", w.lateKept)),
          para("note", w.lateNote),
          facts(w),
          para("file", w.fileRemoves),
          bookAnother(w),
        ],
      };
    case "cancelled_studio":
      return {
        subject: w.studioSubject,
        preheader: w.studioPre,
        blocks: [
          heading(w.studioHeading),
          para("intro", w.studioIntro),
          when("booking.cancel_reason", { block: "email.quote", id: "reason", data: { text: "{{booking.cancel_reason}}", author: "{{appName}}" } }),
          facts(w),
          when("was.shown_paid", para("refund", w.studioBack), w.studioNothing),
          para("file", w.fileRemoves),
          bookAnother(w),
        ],
      };
    case "offer":
      return {
        subject: w.offerSubject,
        preheader: w.offerFirst,
        blocks: [
          heading(w.offerHeading),
          para("intro", w.offerIntro),
          facts(w),
          lines("price", { label: w.price, amount: "{{booking.net_price.money}}" }),
          button("take", w.offerButton, OWN_LINK),
          para("first", w.offerFirst),
          links("leave", { label: w.offerLeave, url: OWN_LINK }),
        ],
      };
    case "review_request":
    case "review_reminder": {
      const again = kind === "review_reminder";
      return {
        subject: again ? w.againSubject : w.reviewSubject,
        preheader: again ? w.againLine : w.reviewPre,
        blocks: [
          heading(w.reviewHeading),
          para("intro", again ? w.againLine : w.reviewIntro),
          // A star opens the page with it chosen, and saves nothing until the guest sends it: mail scanners follow links (FIL-12).
          links("stars", ...[1, 2, 3, 4, 5].map((n) => ({ label: `${String(n)} ${w.star}`, url: `{{reviewLink}}&star=${String(n)}` }))),
          para("hint", w.starsHint),
          button("write", w.reviewButton, "{{reviewLink}}"),
          // Only while the site shows reviews: a studio that keeps them to itself publishes none (`reviews_shown`).
          when("practice.reviews_shown", para("alike", w.reviewAlike)),
          when("stopLink", links("stop", { label: w.reviewStop, url: "{{stopLink}}" })),
          when("stopLink", para("stop-note", w.reviewStopNote)),
        ],
      };
    }
  }
}

const FOOT = "{{appName}} · {{practice.address_line1}}, {{practice.city}}, {{practice.region}} {{practice.zip}}";

function layout(kind: Kind, tag: Tag) {
  const made = isMemberKind(kind) ? memberBlocks(kind, memberWords()[tag], tag) : blocks(kind, emailWords()[tag], tag);
  return { subject: fill(made.subject), preheader: fill(made.preheader), blocks: made.blocks, footer: FOOT };
}

/** The notice to the specialist: what and when, and no guest's name, contact or price (L3-F15). */
function staffLayout(w: Words) {
  return {
    subject: w.staffSubject,
    preheader: w.staffPre,
    blocks: [
      { block: "email.heading", id: "heading", data: { text: w.staffHeading } },
      {
        block: "email.tax-breakdown",
        id: "booking",
        data: {
          lines: [
            { label: "{{service_name}}", amount: `{{record.minutes}} ${w.minutes}` },
            { label: w.when, amount: "{{record.starts_at}}" },
            { label: w.code, amount: "{{record.code}}" },
          ],
        },
      },
      { block: "email.text", id: "who", data: { paras: [w.staffAnyone] } },
      { block: "email.button", id: "diary", data: { label: w.staffOpen, url: "{{recordUrl}}" } },
    ],
    footer: FOOT.replace(/\{\{practice\.[a-z_0-9]+\}\},? ?/g, "").replace(/ · $/, ""),
  };
}

export function emailWords(): Record<Tag, Words> {
  return {
    "en-US": EMAIL_EN,
    "de-DE": EMAIL_DE,
    "fr-FR": EMAIL_FR,
    "da-DK": EMAIL_DA,
    "cs-CZ": EMAIL_CS,
    "ar-EG": EMAIL_AR,
    "zh-CN": EMAIL_ZH_CN,
    "zh-TW": EMAIL_ZH_TW,
  };
}

export function memberWords(): Record<Tag, MemberWords> {
  return {
    "en-US": MEMBER_EN,
    "de-DE": MEMBER_DE,
    "fr-FR": MEMBER_FR,
    "da-DK": MEMBER_DA,
    "cs-CZ": MEMBER_CS,
    "ar-EG": MEMBER_AR,
    "zh-CN": MEMBER_ZH_CN,
    "zh-TW": MEMBER_ZH_TW,
  };
}

/** The mails that carry the booking's calendar entry: an invitation while it holds the time, a cancellation once it does not (L3-F17). */
const WITH_CALENDAR: ReadonlySet<Kind> = new Set(["booked", "deposit_receipt", "moved", "cancelled", "cancelled_late", "cancelled_studio"]);

function varsOf(content: unknown): string[] {
  const found = new Set<string>();
  // `{{name|words}}`: a variable with the words said while it is empty.
  for (const [, name] of JSON.stringify(content).matchAll(/\{\{([A-Za-z_][A-Za-z0-9_.]*)(?:\|[^}]*)?\}\}/g)) found.add(name!);
  return [...found].filter((name) => /^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)*$/.test(name) || name === "appName").sort();
}

/**
 * The mails' own colour: the product's teal, which passes contrast on the button and on links (L3-F6). The name stays
 * the studio's and the sender the workspace's, because both are left empty here; the mark is the workspace's logo if it has one.
 */
const BRAND = { name: "", mark: "logo", accent: "#007167", fromName: "", fromEmail: "" };

export function emailTemplates(): unknown[] {
  const words = emailWords();
  const members = memberWords();
  const of = <T>(pick: (w: Words) => T) => Object.fromEntries(LOCALES.map((tag) => [tag, pick(words[tag])]));
  const nameOf = (kind: Kind) => Object.fromEntries(LOCALES.map((tag) => [tag, isMemberKind(kind) ? members[tag].names[kind] : words[tag].names[kind]]));
  return [
    ...KINDS.map((kind) => ({
      key: templateKey(kind),
      brand: BRAND,
      ...(WITH_CALENDAR.has(kind) ? { calendar: { link: "booking" } } : {}),
      name: nameOf(kind),
      vars: varsOf(layout(kind, "en-US")),
      ...(MUST_CARRY[kind] === undefined ? {} : { mustCarry: MUST_CARRY[kind] }),
      locales: Object.fromEntries(LOCALES.map((tag) => [tag, layout(kind, tag)])),
    })),
    {
      key: STAFF_TEMPLATE,
      brand: BRAND,
      name: of((w) => w.names.staff),
      vars: varsOf(staffLayout(EMAIL_EN)),
      locales: of((w) => staffLayout(w)),
    },
  ];
}
