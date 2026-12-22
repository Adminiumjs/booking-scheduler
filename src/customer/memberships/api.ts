/**
 * MEMBERSHIPS, AS THE PUBLIC CLIENT ANSWERS THEM (Adminium 0.4.0-rc.14 and later).
 *
 * The page is built with the 0.4.0-rc.14 client, which has `memberships`. Its shapes are copied here, as that client
 * declares them, and the page reaches the calls through `membershipsOf`, which hands back the client's own
 * `memberships` where it has one and nothing where it has none: built against an older client, or talking to an
 * Adminium before memberships, the page shows no memberships at all.
 *
 * A few fields are optional here because an older Adminium does not answer them; the page draws more when it does:
 *   - a membership's payment service (`service`, the add-on's key: `payments-paypal` for PayPal), when a cancel
 *     takes effect (`cancelTakesAt`), a grace's end (`graceEndsAt`) and a pause's start (`pausesAt`), from 0.4.0-rc.14;
 *   - whether a trial without a card gives classes (`ways.trialCredits`), from 0.4.0-rc.14;
 *   - what a withdrawal pays and gives back, before it is confirmed (`withdrawPreview`), not answered yet;
 *   - the cancel page's type, reason and end day, and what it was sent with its moment (`cancelForm`), from 0.4.3,
 *     which this release of Bookings needs (an older Adminium refuses those fields);
 *   - whether the UK subscription rules apply (`ukRules`), and each plan's `minimumTotal` and `reminderDays`, from 0.4.3;
 *   - a dearer price offered that changes only with the member's yes (`priceOffer`, the `accept-price` action and
 *     `acceptPrice`), and a UK renewal's cooling-off (`coolingOffUntil`), from 0.4.4.
 */
import type { PublicClient } from "@adminiumjs/public-client";

/** A plan a person may join, as `memberships.available` answers it. Amounts are decimal strings in `currency`. */
export interface PublicMembershipPlan {
  key: string;
  name: string;
  amount: string;
  currency: string;
  period: "day" | "week" | "month" | "year";
  /** Every how many periods it renews (2 with `month`: every two months). */
  periodCount: number;
  /** Days free before the first charge; 0 while trials are off. */
  trialDays: number;
  /** A one-off fee with the first charge, or null. */
  joiningFee: string | null;
  /** The periods a member is held to before a cancel takes effect, or null. */
  minimumPeriods: number | null;
  /** The periods it runs for and then ends, or null for until cancelled. */
  maxPeriods: number | null;
  maxQuantity: number;
  /** The least a member pays by doing nothing (0.4.3): the price over the minimum term and the joining fee. */
  minimumTotal?: string;
  /** Days before a renewal its reminder goes, where the UK rules ask for one (0.4.3). */
  reminderDays?: number;
}

/** Which ways of joining are open now: all false while no live payment service is on. */
export interface PublicMembershipWays {
  /** Paid by a payment service that charges each period. */
  provider: boolean;
  /** A free trial, with no card taken. */
  trial: boolean;
  /** A free trial that takes a card first, charged when it ends. */
  trialWithCard: boolean;
  /** Paid each period by a pay link. */
  link: boolean;
  /** Whether a trial without a card gives the plan's classes (an older Adminium does not say: read as no, the studio's default). */
  trialCredits?: boolean;
}

export type PublicMembershipStatus = "pending" | "trialing" | "active" | "past_due" | "lapsed" | "paused" | "cancelling" | "ended";
export type PublicMembershipAction = "pay" | "cancel" | "undo-cancel" | "manage" | "change" | "upgrade" | "join" | "withdraw" | "accept-price";

/**
 * A dearer price the studio offered, which changes only if the member accepts it (Germany: silence is no yes). Per
 * period, before the quantity; `from` is the renewal it would be charged from. Whoever never accepts keeps `previous`.
 */
export interface PublicPriceOffer {
  amount: string;
  previous: string;
  currency: string;
  from: string;
}

/** One membership the signed-in person holds, as `memberships.mine` answers it. Moments are ISO instants. */
export interface PublicMembership {
  id: string;
  status: PublicMembershipStatus;
  /** Whether it gives access now (what members-only services go by). */
  current: boolean;
  /** The plan's key, as `available` names it. */
  plan: string;
  /** A plan booked for the next renewal, or null. */
  nextPlan: string | null;
  quantity: number;
  way: "provider" | "trial" | "link";
  paidThrough: string | null;
  renewsAt: string | null;
  trialEndsAt: string | null;
  /** When it ends (cancelled at its period's end), or ended. */
  endsAt: string | null;
  actions: PublicMembershipAction[];
  /** The payment add-on a card membership is paid through (`payments-stripe`, `payments-paypal`), or null. */
  service?: string | null;
  /** When it was taken out. */
  startedAt?: string;
  /** The day it starts and is first charged, where that is later (0.4.9), or null. */
  startsAt?: string | null;
  /** Somebody else pays for it (0.4.9): the signed-in person is its member and may do nothing with it. */
  paidByOther?: boolean;
  /** When a past-due membership's grace ends, or null. */
  graceEndsAt?: string | null;
  /** When a booked pause begins, or null. */
  pausesAt?: string | null;
  /** When a cancel asked now takes effect (the end of what was paid, or of the minimum term), or null. */
  cancelTakesAt?: string | null;
  /** A dearer price waiting for the member's yes, or null (0.4.4). */
  priceOffer?: PublicPriceOffer | null;
  /** Until when withdraw stands for a UK renewal's cooling-off, or null (0.4.4). */
  coolingOffUntil?: string | null;
}

/** What an upgrade at once would charge now, before the member confirms it. */
export interface PublicMembershipPreview {
  amount: string;
  currency: string;
  /** The end of the paid period the charge runs to; null in a trial. */
  until: string | null;
  /** What each period costs after it. */
  then: string;
}

/** What a withdrawal would keep and give back (not answered yet). */
export interface PublicWithdrawPreview {
  owed: string;
  refund: string;
}

export interface PublicMembershipStart {
  members?: string;
  plan: string;
  way: "provider" | "trial" | "link";
  quantity?: number;
  legal?: { version: string; earlyStart: boolean };
  locale?: string;
}

/** What the cancel page sends (§ 312k BGB): the type and its reason, who, which plan, and the end day (none: earliest). */
export interface PublicCancelFormInput {
  kind: "ordinary" | "extraordinary";
  reason?: string;
  name: string;
  email: string;
  plan?: string;
  endsOn?: string;
  locale?: string;
}

/** The same answer for any address: where the confirmation goes (masked), when it arrived, and what was sent. */
export interface PublicCancelFormReceipt {
  sentTo: string;
  receivedAt: string;
  kind: "ordinary" | "extraordinary";
  endsOn: string | null;
  plan: string | null;
}

/** The calls, as `client.memberships` makes them. */
export interface PublicMemberships {
  available(options?: { members?: string; signal?: AbortSignal }): Promise<{ plans: PublicMembershipPlan[]; ways: PublicMembershipWays; ukRules?: boolean }>;
  start(input: PublicMembershipStart): Promise<{ id: string; next: "page" | "trialing"; url: string | null }>;
  mine(options?: { members?: string; signal?: AbortSignal }): Promise<{ member: boolean; memberships: PublicMembership[] }>;
  pay(id: string): Promise<{ url: string | null }>;
  cancel(id: string, options?: { locale?: string }): Promise<{ url: string | null }>;
  undoCancel(id: string): Promise<{ url: string | null }>;
  manage(id: string, options?: { locale?: string }): Promise<{ url: string | null }>;
  change(id: string, plan: string, when: "renewal" | "now"): Promise<{ url: string | null }>;
  preview(id: string, plan: string): Promise<PublicMembershipPreview>;
  join(id: string, options?: { locale?: string }): Promise<{ url: string | null }>;
  withdraw(id: string): Promise<{ url: string | null }>;
  /** Not answered yet: what a withdrawal keeps and gives back. */
  withdrawPreview?(id: string): Promise<PublicWithdrawPreview>;
  /** The cancel page, with no sign-in (0.4.3: the type, reason and end day; the moment and what was sent). */
  cancelForm?(input: PublicCancelFormInput): Promise<PublicCancelFormReceipt>;
  /** The member's yes to a dearer price offered, signed in (0.4.4). */
  acceptPrice?(id: string): Promise<{ url: string | null }>;
}

/** The client's own `memberships`, where the client and the Adminium behind it have them; null otherwise. */
export function membershipsOf(client: PublicClient | null | undefined): PublicMemberships | null {
  const found = (client as unknown as { memberships?: unknown } | null | undefined)?.memberships;
  if (found === null || typeof found !== "object") return null;
  const calls = found as Partial<Record<keyof PublicMemberships, unknown>>;
  return typeof calls.available === "function" && typeof calls.mine === "function" && typeof calls.start === "function" ? (found as PublicMemberships) : null;
}

/** Why a start or an action was refused, as Adminium names it (`PUBLIC_MEMBERSHIP_REFUSED`'s `reason`). */
export type MembershipRefusal = "already-a-member" | "plan-closed" | "paused" | "trial-used" | "sign-in" | "other";

/** A refusal, in what the page says of it. */
export function refusalOfMembership(error: unknown): MembershipRefusal {
  const e = error as { code?: unknown; status?: unknown; params?: Record<string, unknown> } | null;
  if (e === null || typeof e !== "object") return "other";
  const code = String(e.code ?? "");
  const reason = typeof e.params?.["reason"] === "string" ? e.params["reason"] : "";
  if (code === "PUBLIC_MEMBERSHIP_REFUSED") {
    if (reason === "already-a-member") return "already-a-member";
    if (reason === "trial-used") return "trial-used";
    if (reason === "service-away") return "paused";
    if (reason === "way-off" || reason === "quantity") return "plan-closed";
    return "other";
  }
  // A plan no longer on sale is no row the key reads.
  if (code === "PUBLIC_REF_NOT_FOUND") return "plan-closed";
  if (code === "PUBLIC_SWITCHED_OFF") return "paused";
  // A session that only found the person by their details, or none: sign in again by e-mail.
  if (code === "PUBLIC_CLAIM_LEVEL" || code === "PUBLIC_CODE_STEP_UP" || e.status === 401) return "sign-in";
  return "other";
}
