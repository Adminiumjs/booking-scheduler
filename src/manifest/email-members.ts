/**
 * A member's e-mails' words, in the eight languages: welcome, the renewal ahead, a pay link due, a payment that did
 * not come through, on hold, a trial's end (three days ahead, the last day, ended early by the studio), ending, ended,
 * a new price, a change of plan booked, an upgrade paid, and a pause booked or taken back. Words only, as
 * `email-en.ts` is, so a screen may read them without the manifest; the layout is `emails.ts`'s.
 *
 * The short marks stand for the outbox's variables and stay as they are (`emails.ts` expands them):
 *
 *   {PLAN} the plan · {PRICE} its price · {EVERY} how often it is billed · {FEE} its joining fee
 *   {RENEWS} the next renewal · {THROUGH} the last day paid for · {N} the member's first name · {STUDIO} the studio
 *   {TRIAL} the trial's last day · {TRIALT} the time it ends · {TRIALDAY} "today", "tomorrow" or the day
 *   {WASTRIAL} the end it had before · {PAUSE} the day a pause begins · {MOVES} the day a new price starts
 *   {NEXT} the plan a change waits for · {NEXTPRICE} its price
 *   {AMOUNT} a period's amount · {PFROM} {PTO} its first and last day
 *   {NEWPLAN} the plan an upgrade moved to · {NEWPRICE} its price · {EXTRA} the classes it added
 *
 * Every language but English is an unreviewed draft until a native speaker has read it. Sentences that name a person
 * need no grammatical gender (L3-F19).
 */
import type { MemberKind } from "./outbox.ts";

export interface MemberWords {
  names: Record<MemberKind, string>;
  price: string;
  unlimited: string;
  renews: string;
  paidThrough: string;
  way: string;
  manage: string;
  book: string;
  keep: string;
  /** Under a trial's button: the link signs in, and joining is still the member's own step. */
  signInFirst: string;
  cancelMine: string;
  /** A price or a plan that changes: a PayPal member approves it on the member page first. */
  paypal: string;

  welcomeSubject: string;
  welcomePre: string;
  welcomeHeading: string;
  paid: string;
  firstRenewal: string;
  classesNow: string;
  creditsUntil: string;
  welcomeEarly: string;
  welcomeNoEarly: string;
  welcomeCancel: string;
  keepIt: string;
  /** The app's own short terms of a membership, while the studio has written none. */
  appTerms: string;

  renewalSubject: string;
  renewalPre: string;
  renewalHeading: string;
  newPriceFrom: string;
  renewalStop: string;

  payDueSubject: string;
  payDuePre: string;
  payDueHeading: string;
  payDueBody: string;
  payNow: string;
  payDueNote: string;

  failedSubject: string;
  failedPre: string;
  failedHeading: string;
  failedBody: string;
  fixPayment: string;

  lapsedSubject: string;
  lapsedPre: string;
  lapsedHeading: string;
  lapsedBody: string;
  payBack: string;

  trialSoonSubject: string;
  trialSoonPre: string;
  trialSoonHeading: string;
  trialSoonBody: string;
  trialFee: string;
  trialTodaySubject: string;
  trialTodayPre: string;
  trialTodayHeading: string;
  trialTodayBody: string;
  trialMovedSubject: string;
  trialMovedPre: string;
  trialMovedHeading: string;
  trialMovedBody: string;

  endingSubject: string;
  endingPre: string;
  endingHeading: string;
  endingBody: string;
  endedSubject: string;
  endedPre: string;
  endedHeading: string;
  endedBody: string;
  /** The same, for a trial that ended: it had no paid day. */
  endedTrial: string;
  joinAgain: string;

  priceSubject: string;
  pricePre: string;
  priceHeading: string;
  priceBody: string;
  /** A change to a dearer plan, which is a new price too. */
  priceNextBody: string;
  priceKeep: string;

  changeSubject: string;
  changePre: string;
  changeHeading: string;
  /** The same, for a membership with no renewal day on file. */
  changeLater: string;
  changeTitle: string;
  changeFrom: string;
  changeTo: string;
  changeStarts: string;

  upgradedSubject: string;
  upgradedPre: string;
  upgradedHeading: string;
  upgradedTitle: string;
  paidToday: string;
  extraClasses: string;
  extraUntil: string;
  fromRenewal: string;

  pauseSubject: string;
  pausePre: string;
  pausedHeading: string;
  pausedBody: string;
  resumedHeading: string;
  resumedBody: string;
}

export const MEMBER_EN: MemberWords = {
  names: {
    member_welcome: "Membership: welcome",
    member_renewal: "Membership: renewal ahead",
    member_pay_due: "Membership: payment due",
    member_failed: "Membership: payment didn't come through",
    member_lapsed: "Membership: on hold",
    member_trial_soon: "Trial: three days left",
    member_trial_today: "Trial: last day",
    member_trial_moved: "Trial: ended early by the studio",
    member_ending: "Membership: ending",
    member_ended: "Membership: ended",
    member_price: "Membership: new price",
    member_plan_change: "Membership: change of plan booked",
    member_upgraded: "Membership: upgraded",
    member_pause: "Membership: paused or resumed",
  },
  price: "Price",
  unlimited: "Unlimited",
  renews: "Renews",
  paidThrough: "Paid up to",
  way: "How you pay",
  manage: "Manage your membership",
  book: "Book a class",
  keep: "Keep my membership",
  signInFirst: "You sign in first. Nothing joins by itself.",
  cancelMine: "Cancel my membership",
  paypal: "Paying through PayPal? Approve the change from Your membership: until you do, nothing changes.",

  welcomeSubject: "Welcome to {PLAN}, {N}",
  welcomePre: "You're a member of {PLAN}.",
  welcomeHeading: "You're a member, {N}",
  paid: "Paid",
  firstRenewal: "First renewal",
  classesNow: "Classes this period",
  creditsUntil: "{CREDITS}, until {THROUGH}",
  welcomeEarly: "You asked us to start at once. You may still withdraw within 14 days of joining; you would pay for the days already used.",
  welcomeNoEarly: "You may withdraw within 14 days of joining, and you get back what you paid.",
  welcomeCancel: "Cancel online at any time from Your membership: it ends at the end of the period you have paid for.",
  keepIt: "Keep this e-mail: it holds your membership, our terms and how to withdraw.",
  appTerms: "A membership starts when we e-mail you this welcome, and renews each period until it is cancelled. Prices are what you pay: there is no tax line, tip or service charge. Payments are made on the payment service's own page; we never see your card.",

  renewalSubject: "Your {PLAN} renews on {RENEWS}",
  renewalPre: "Cancel online before then if you want to stop.",
  renewalHeading: "Your {PLAN} renews on {RENEWS}",
  newPriceFrom: "New price from {MOVES}",
  renewalStop: "To stop, cancel online from Your membership before {RENEWS}. You keep your classes until {THROUGH}.",

  payDueSubject: "Your {PLAN} is due on {PFROM}",
  payDuePre: "Pay {AMOUNT} to keep your {PLAN}.",
  payDueHeading: "Your next period is due on {PFROM}",
  payDueBody: "Pay {AMOUNT} for {PFROM} to {PTO} to keep your {PLAN}.",
  payNow: "Pay now · {AMOUNT}",
  payDueNote: "Nothing is charged by itself. You can also pay at the studio.",

  failedSubject: "Your {PLAN} payment didn't come through",
  failedPre: "Update your card or pay to keep your classes.",
  failedHeading: "Your payment didn't come through, {N}",
  failedBody: "The last payment for your {PLAN} didn't come through. Update your card, or pay from Your membership, to keep your classes.",
  fixPayment: "Update your card or pay",

  lapsedSubject: "Your {PLAN} is on hold",
  lapsedPre: "The last payments didn't come through. Pay to come back.",
  lapsedHeading: "Your membership is on hold",
  lapsedBody: "The payments for your {PLAN} didn't come through, so your classes are on hold. Pay what is owed to come back: your classes start again at once.",
  payBack: "Pay and come back",

  trialSoonSubject: "Your trial ends {TRIAL}",
  trialSoonPre: "Keep {PLAN} for {PRICE} ({EVERY}).",
  trialSoonHeading: "Three days left in your trial",
  trialSoonBody: "Your {PLAN} trial ends {TRIAL} at {TRIALT}. Keep it for {PRICE} ({EVERY}).",
  trialFee: "Joining adds a {FEE} joining fee, once.",
  trialTodaySubject: "Your trial ends {TRIALDAY} at {TRIALT}",
  trialTodayPre: "Keep {PLAN} before {TRIALT}.",
  trialTodayHeading: "Your trial ends {TRIALDAY}",
  trialTodayBody: "At {TRIALT} your {PLAN} trial ends. Join before then and your paid period starts at once; the rest of your trial is included.",
  trialMovedSubject: "Your trial now ends {TRIAL}",
  trialMovedPre: "{STUDIO} is ending trials without a card early.",
  trialMovedHeading: "Your trial ends on {TRIAL}",
  trialMovedBody: "{STUDIO} is ending trials without a card early. Yours ends {TRIAL} at {TRIALT} instead of {WASTRIAL}.",

  endingSubject: "Your {PLAN} is ending",
  endingPre: "You can still book until it ends.",
  endingHeading: "Your membership is ending",
  endingBody: "Your {PLAN} is cancelled. It ends at the end of the time paid for, or of your plan's minimum term if that is later. Until then you can still book, and nothing is charged after it.",
  endedSubject: "Your {PLAN} has ended",
  endedPre: "Thanks for being a member. Join again any time.",
  endedHeading: "Your membership has ended",
  endedBody: "Your {PLAN} has ended: your last day was {THROUGH}. Thanks for being a member, {N}.",
  endedTrial: "Your {PLAN} trial has ended. Thanks for trying it, {N}.",
  joinAgain: "Join again",

  priceSubject: "{PLAN}: a new price from {MOVES}",
  pricePre: "Your price changes at your first renewal at least 30 days from today.",
  priceHeading: "A new price for {PLAN}",
  priceBody: "From {MOVES}, {PLAN} is {PRICE} ({EVERY}).",
  priceNextBody: "From {MOVES}, you move to {NEXT} at {NEXTPRICE}.",
  priceKeep: "Every renewal before {MOVES} stays at your current price.",

  changeSubject: "Your plan changes to {NEXT}",
  changePre: "Your plan changes at your next renewal.",
  changeHeading: "{NEXT} from {RENEWS}",
  changeLater: "{NEXT} from your next renewal",
  changeTitle: "Your change",
  changeFrom: "From",
  changeTo: "To",
  changeStarts: "Starts",

  upgradedSubject: "Your upgrade is paid",
  upgradedPre: "{AMOUNT} paid. Your new plan is on now.",
  upgradedHeading: "You're on {NEWPLAN}",
  upgradedTitle: "Upgrade",
  paidToday: "Paid today",
  extraClasses: "Classes added",
  extraUntil: "{EXTRA}, until {PTO}",
  fromRenewal: "From {RENEWS}",

  pauseSubject: "Your {PLAN} and its pause",
  pausePre: "What changes, and from when.",
  pausedHeading: "Paused from {PAUSE}",
  pausedBody: "You keep your classes until {THROUGH}. From {PAUSE} nothing is charged until the studio resumes your membership.",
  resumedHeading: "Welcome back, {N}",
  resumedBody: "{PLAN} is on again.",
};
