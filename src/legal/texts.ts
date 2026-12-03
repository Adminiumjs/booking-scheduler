/**
 * The legal lines Bookings places, in the eight languages it ships.
 *
 * The law's fixed lines are `@adminiumjs/legal-kit`'s, one source for every app: the EU's model withdrawal form, the
 * contract buttons' words ("Book and pay" for a booking, "Buy and pay" for a gift card or a pack, a plain "Book" for a
 * visit already paid from a pack), the two withdrawal buttons (§ 356a BGB), the "no right of withdrawal" line for a
 * leisure booking on a set date (§ 312g(2) no. 9 BGB) and the express request to start a service inside the 14 days
 * (§ 356(5), § 357a(2) BGB). The app never words or translates them, and no skin reaches them.
 *
 * Two lines are Bookings' own, because no other app has them: "Required to book this time." under the early-start
 * tick, and the cancellation policy's locked line that the legal right of withdrawal stays (V11). Everything else
 * legal is the studio's own text (its legal notice, privacy notice, terms and withdrawal information), kept by
 * Adminium per install, which the app never writes.
 *
 * Product research, not legal advice. Drafts until a native speaker and the owner's legal review have read them.
 */
import { BUTTON_WORDS, EARLY_START_REQUEST, MODEL_FORM, NO_WITHDRAWAL, WITHDRAWAL_BUTTONS, type ModelForm } from "@adminiumjs/legal-kit";

import { LOCALES, type Tag } from "../manifest/labels.ts";

export { MODEL_FORM, type ModelForm };

/** The locked lines, one set per language. */
export interface Locked {
  /** A booking that creates a duty to pay: online, by deposit, or at the studio. */
  bookPay: string;
  /** A gift card or a pack. */
  buyPay: string;
  /** A visit paid from a pack: nothing is paid at it. */
  book: string;
  /** The withdrawal button (§ 356a BGB), and the one that sends the declaration. */
  cancelContract: string;
  confirmCancel: string;
  /** The early-start tick (§ 356(5), § 357a(2) BGB). */
  earlyStart: string;
  earlyRequired: string;
  /** A leisure booking on a set date (§ 312g(2) no. 9 BGB). */
  noWithdrawal: string;
  /** The cancellation policy's line that the legal right stays. */
  rightStays: string;
}

/** Bookings' own two lines. */
const OWN: Record<Tag, Pick<Locked, "earlyRequired" | "rightStays">> = {
  "en-US": {
    earlyRequired: "Required to book this time.",
    rightStays: "Your legal right of withdrawal is not affected: within 14 days of booking you may withdraw at no cost as long as we have not started.",
  },
  "de-DE": {
    earlyRequired: "Erforderlich, um diesen Termin zu buchen.",
    rightStays: "Ihr gesetzliches Widerrufsrecht bleibt unberührt: Innerhalb von 14 Tagen nach der Buchung können Sie kostenlos widerrufen, solange wir noch nicht begonnen haben.",
  },
  "fr-FR": {
    earlyRequired: "Nécessaire pour réserver ce créneau.",
    rightStays: "Votre droit légal de rétractation n'est pas affecté : dans les 14 jours suivant la réservation, vous pouvez vous rétracter sans frais tant que nous n'avons pas commencé.",
  },
  "da-DK": {
    earlyRequired: "Påkrævet for at booke denne tid.",
    rightStays: "Din lovbestemte fortrydelsesret berøres ikke: inden for 14 dage efter bookingen kan du fortryde uden omkostninger, så længe vi ikke er gået i gang.",
  },
  "cs-CZ": {
    earlyRequired: "Nutné pro rezervaci tohoto termínu.",
    rightStays: "Vaše zákonné právo na odstoupení od smlouvy tím není dotčeno: do 14 dnů od rezervace můžete bezplatně odstoupit, dokud jsme nezačali.",
  },
  "ar-EG": {
    earlyRequired: "مطلوب لحجز هذا الموعد.",
    rightStays: "لا يتأثر حقك القانوني في الانسحاب: خلال 14 يومًا من الحجز يمكنك الانسحاب دون أي تكلفة ما دمنا لم نبدأ.",
  },
  "zh-CN": {
    earlyRequired: "预订此时段时必须勾选。",
    rightStays: "您的法定撤销权不受影响：预约后14天内，只要我们尚未开始，您可以免费撤销。",
  },
  "zh-TW": {
    earlyRequired: "預訂此時段時必須勾選。",
    rightStays: "您的法定撤銷權不受影響：預約後14天內，只要我們尚未開始，您可以免費撤銷。",
  },
};

export const LOCKED: Record<Tag, Locked> = Object.fromEntries(
  LOCALES.map((tag) => [
    tag,
    {
      bookPay: BUTTON_WORDS[tag].book,
      buyPay: BUTTON_WORDS[tag].buy,
      book: BUTTON_WORDS[tag].bookPrepaid,
      cancelContract: WITHDRAWAL_BUTTONS[tag].start,
      confirmCancel: WITHDRAWAL_BUTTONS[tag].confirm,
      earlyStart: EARLY_START_REQUEST[tag],
      noWithdrawal: NO_WITHDRAWAL[tag].leisureSetDate,
      ...OWN[tag],
    } satisfies Locked,
  ]),
) as Record<Tag, Locked>;

/** One language's locked lines; English for a language the app does not ship. */
export const lockedFor = (tag: string): Locked => LOCKED[tag as Tag] ?? LOCKED["en-US"];

/** The model form in one language; English for a language the app does not ship. */
export const modelFormFor = (tag: string): ModelForm => MODEL_FORM[tag as Tag] ?? MODEL_FORM["en-US"];
