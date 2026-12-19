/**
 * The legal lines Bookings places, in the eight languages it ships.
 *
 * The law's fixed lines are `@adminiumjs/legal-kit`'s, one source for every app: the EU's model withdrawal form, the
 * contract buttons' words ("Book and pay" for a booking, "Buy and pay" for a gift card or a pack, a plain "Book" for a
 * visit already paid from a pack), the two withdrawal buttons (§ 356a BGB), the "no right of withdrawal" line for a
 * leisure booking on a set date (§ 312g(2) no. 9 BGB) and the express request to start a service inside the 14 days
 * (§ 356(5), § 357a(2) BGB), and the cancel page's words (§ 312k BGB: "Verträge hier kündigen", "jetzt kündigen", the
 * type of cancellation and the end). The app never words or translates them, and no skin reaches them. Each is read through
 * the kit's `kitSetIn`, set by set: in the kit's eight languages its own words, locked; in a language the server added,
 * the words written there for the kit (by its ids, `_words/legal`), else the English.
 *
 * Two lines are Bookings' own, because no other app has them: "Required to book this time." under the early-start
 * tick, and the cancellation policy's locked line that the legal right of withdrawal stays (V11). They are the
 * customer pages' words `law.earlyRequired` and `law.rightStays` (`translations/customer/`), which the folder locks in
 * the eight languages; `./locked.ts` reads them for the e-mails, the pages through their own words. Everything else
 * legal is the studio's own text (its legal notice, privacy notice, terms and withdrawal information), kept by
 * Adminium per install, which the app never writes.
 *
 * Product research, not legal advice. Drafts until a native speaker and the owner's legal review have read them.
 */
import { BUTTON_WORDS, CANCEL_PAGE_WORDS, EARLY_START_REQUEST, kitSetIn, MODEL_FORM, NO_WITHDRAWAL, WITHDRAWAL_BUTTONS, type CancelPageWords, type ModelForm } from "@adminiumjs/legal-kit";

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
  /** The cancel page (§ 312k BGB): its button on every page, its send button, the type and the end it asks for. */
  cancelPage: CancelPageWords;
  /** The early-start tick (§ 356(5), § 357a(2) BGB). */
  earlyStart: string;
  earlyRequired: string;
  /** A leisure booking on a set date (§ 312g(2) no. 9 BGB). */
  noWithdrawal: string;
  /** The cancellation policy's line that the legal right stays. */
  rightStays: string;
}

/** Bookings' own two lines, in a language: the customer pages' `law.earlyRequired` and `law.rightStays`. */
export type OwnLines = Pick<Locked, "earlyRequired" | "rightStays">;

/**
 * One language's locked lines: the kit's through `kitSetIn` (`written` is the kit's words written on the server for a
 * language it does not ship, by its ids), and Bookings' own two as the customer pages' words say them.
 */
export function lockedIn(tag: string, own: OwnLines, written: Readonly<Record<string, string>> = {}): Locked {
  const buttons = kitSetIn(BUTTON_WORDS, "buttons", tag, written);
  const withdrawal = kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", tag, written);
  return {
    bookPay: buttons.book,
    buyPay: buttons.buy,
    book: buttons.bookPrepaid,
    cancelContract: withdrawal.start,
    confirmCancel: withdrawal.confirm,
    cancelPage: kitSetIn(CANCEL_PAGE_WORDS, "cancelPage", tag, written),
    earlyStart: kitSetIn(EARLY_START_REQUEST, "earlyStart", tag, written),
    noWithdrawal: kitSetIn(NO_WITHDRAWAL, "noWithdrawal", tag, written).leisureSetDate,
    ...own,
  };
}

/** The model form in one language: the kit's, or in a language it does not ship the words written there, else English. */
export const modelFormIn = (tag: string, written: Readonly<Record<string, string>> = {}): ModelForm => kitSetIn(MODEL_FORM, "modelForm", tag, written);
