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
import { EMAIL_AR, EMAIL_CS, EMAIL_DA, EMAIL_DE, EMAIL_FR, EMAIL_ZH_CN, EMAIL_ZH_TW } from "./email-words.ts";
import { emailForm, emailLocked, LEGAL_EMAIL_WORDS } from "./emails-legal.ts";
import { LOCALES, type Tag } from "./labels.ts";
import { KINDS, templateKey, type Kind } from "./outbox.ts";

export { EMAIL_EN, type Words };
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
 * What a contract's confirmation carries below it. A sale's: the legal texts of the version it was made under
 * (Adminium 0.3.86, `{{purchase.legal.*}}`), never a text published since, which version that is and when the customer
 * accepted it. A booking's: the studio's texts as published when it is sent (`{{legal.*}}`) and which version, since a
 * booking keeps no version yet (`tables.ts`). Its terms (where those texts hold none: the studio's from its settings,
 * else the app's own short terms); the withdrawal information with the EU's model form, or for a leisure booking on a
 * set date the "no right of withdrawal" line, never both; and the record of an early start asked for. A sale always
 * carries the right. Product research, not legal advice.
 */
function legalParts(tag: Tag, about: "booking" | "sale"): Block[] {
  const lw = LEGAL_EMAIL_WORDS[tag];
  const lk = emailLocked(tag);
  const form = emailForm(tag);
  const row = about === "sale" ? "purchase" : "booking";
  // The version the row was made under (a sale), or the install's texts as published now (a booking).
  const version = about === "sale" ? "purchase.legal" : "legal";
  // A sale always carries the right; a booking unless it is leisure on a set date.
  const right = (block: Block) => (about === "sale" ? block : when("booking.withdrawal_right", block));
  const accepted = lw.acceptedLine.replace("{AT}", `{{${row}.terms_accepted_at.date}}, {{${row}.terms_accepted_at.time}}`);
  return [
    para("keep-it", lw.keepIt),
    subheading("terms-title", lw.termsTitle),
    when(`${version}.terms`, para("terms", `{{${version}.terms}}`)),
    onlyWithout(`${version}.terms`, when("practice.terms", para("terms-own", "{{practice.terms}}"), about === "sale" ? lw.appSaleTerms : lw.appTerms)),
    when(`${version}.version`, para("terms-version", lw.versionLine.replace("{N}", `{{${version}.version}}`))),
    ...(about === "sale" ? [when(`${row}.terms_accepted_at`, para("terms-accepted", accepted))] : []),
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
  booked: ["right-stays", "terms", "terms-own", "terms-version", "no-withdrawal", "withdraw", "withdraw-own", "form", "early"],
  deposit_receipt: ["right-stays", "terms", "terms-own", "terms-version", "no-withdrawal", "withdraw", "withdraw-own", "form", "early"],
  pack_bought: ["policy", "terms", "terms-own", "terms-version", "terms-accepted", "withdraw", "withdraw-own", "form"],
  card_bought: ["policy", "terms", "terms-own", "terms-version", "terms-accepted", "withdraw", "withdraw-own", "form"],
};

function blocks(kind: Kind, w: Words, tag: Tag): { subject: string; preheader: string; blocks: Block[] } {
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
          para("alike", w.reviewAlike),
          when("stopLink", links("stop", { label: w.reviewStop, url: "{{stopLink}}" })),
          when("stopLink", para("stop-note", w.reviewStopNote)),
        ],
      };
    }
  }
}

const FOOT = "{{appName}} · {{practice.address_line1}}, {{practice.city}}, {{practice.region}} {{practice.zip}}";

function layout(kind: Kind, tag: Tag) {
  const made = blocks(kind, emailWords()[tag], tag);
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
  const of = <T>(pick: (w: Words) => T) => Object.fromEntries(LOCALES.map((tag) => [tag, pick(words[tag])]));
  return [
    ...KINDS.map((kind) => ({
      key: templateKey(kind),
      brand: BRAND,
      ...(WITH_CALENDAR.has(kind) ? { calendar: { link: "booking" } } : {}),
      name: of((w) => w.names[kind]),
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
